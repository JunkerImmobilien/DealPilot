// beleihungswert.js  (v2630)
//
// INDIKATIVER BELEIHUNGSWERT-CHECK nach der Beleihungswertermittlungsverordnung
// (BelWertV i. d. F. vom 04.10.2022, BGBl. I 2022 S. 1614, Anlagen S. 1713). Kein Gutachten nach
// § 5 BelWertV, keine Beleihungswertfestsetzung (§ 16 Abs. 1 PfandBG) - eine
// Naeherung aus dem Marktbericht, damit der Kunde vor dem Bankgespraech weiss,
// wo die Bank ungefaehr landen wird.
//
// Marcel 21.10.2026 (E8 freigegeben): im Bank-Export, klar getrennt vom
// Verkehrswert, nie als Gutachten bezeichnet.
//
// REINER KERN. Liest keine Einstellungen, keine Datenbank, keine Uhr. Was
// sich am Markt aendert (Mindestkapitalisierungszins der BaFin, Rendite der
// 30-jaehrigen Bundesanleihe), kommt als PARAMETER; die Zahlen der Verordnung
// selbst stehen hier als benannte Konstanten mit Paragraf.
//
// Wortlaut nachgelesen am 21.10.2026 auf gesetze-im-internet.de/belwertv
// (§§ 4, 9, 10, 11, 12, 16, 19, 24, Anlagen 1-3) und /pfandbg (§§ 14, 16);
// Mindestsaetze gegen die Bekanntgabe der BaFin (Pfandbriefbanken ->
// Bekanntgabe BelWertV: seit 01.01.2024 Wohnen 5,5 %, Gewerbe 6,5 %) und
// eine Fachveroeffentlichung vom 08.12.2025 (unveraendert auch 2026).
// Nachgeprueft 06.12.2026 fuer 2027: BaFin-Seite unveraendert, Rendite 30 J.
// am 30.11.2026 3,76 % (Bundesbank) -> weiter Obergrenze 5,5 / 6,5 %.

// v6850 · Marcel 08.12.2026: „Geben wir den BelWertV jetzt auch an … passenden Sicherheitsabschlag und
// Kapitalisierungszins? Also wie es richtig gerechnet wird?“ Wortlaut erneut gelesen am 08.12.2026
// (gesetze-im-internet.de/belwertv §§ 3, 4, 9-17, 19, 24, Anlagen 1-3, /pfandbg §§ 14, 16; BaFin-Bekanntgabe
// unveraendert „seit 1.1.2024“ 5,5 / 6,5 %). Bericht: Dateien/Konzepte/BelWertV-Recherche-2026-12-08.md.
// Nachgezogen: Instandhaltung nach Anlage 1 auf die Herstellungskosten OHNE Baunebenkosten, Aussenanlagen
// hoechstens 5 % des (ungekuerzten) Herstellungswerts (§ 16 Abs. 1 Satz 4), Rechenweg je Verfahren mit
// Fundstelle (rechenweg.ertrag / .sach / .ergebnis, EINE Stelle fuer Bank-Export, Profi-Bericht, Connector),
// Hinweise zu § 12 Abs. 5, § 14 Satz 4, § 11 Abs. 7 und § 24 Abs. 3/3a, Kundentext ohne Gedankenstrich und Semikolon.
// Anlage 3 BelWertV ist KEINE Tabelle mit Mindestzinsen je Nutzungsart mehr (das war die Fassung 2006),
// sondern fuehrt nur Aufschlaege fuer Sondernutzungen (0,5 bzw. 1,0 Prozentpunkte) - fuer Wohnen,
// Buero und Handel ist der Aufschlag 0.

import { mitInternenVerfahren } from './zwei_verfahren.js';   /* v6120 */

export const VERSION = 'v7070';   // v6950: Erbbaurecht-Deckel (erbbauAusBericht) · v7070: Erbbaurecht im Sach-/Vergleichs-/Ertragswert (§ 21), Marktabschlag § 4 Abs. 2 Satz 4

/* ── Zahlen der Verordnung ─────────────────────────────────────────── */
export const BELWERTV = Object.freeze({
  bwk_min_quote: 0.15,             // § 11 Abs. 2 Satz 3: Verwaltung + Instandhaltung + Mietausfall >= 15 % des Rohertrags
  mietausfall_wohnen: 0.02,        // Anlage 1, Mietausfallwagnis a) Wohnungsbau
  mietausfall_gewerbe: 0.04,       // Anlage 1, Mietausfallwagnis b) gewerbliche Objekte
  verwaltung_gewerbe: 0.01,        // Anlage 1, Verwaltungskosten b) 1 % des Jahresrohertrags
  instandhaltung_wohnen_hk: 0.005, // Anlage 1, Instandhaltung b) 0,5 % der Herstellungskosten (Wohngebaeude, mittlerer Standard)
  aufschlag_wohnen_pp: 3,          // § 12 Abs. 4 Satz 1
  aufschlag_gewerbe_pp: 4,
  korridor_wohnen: [3.5, 5.5],     // § 12 Abs. 4 Satz 3
  korridor_gewerbe: [4.5, 6.5],
  sicherheitsabschlag_hk: 0.10,    // § 16 Abs. 2
  aussenanlagen_max: 0.05,         // § 16 Abs. 1 Satz 4 (im Regelfall)
  sicherheitsabschlag_vergleich: 0.10, // § 19 Abs. 1 Satz 2
  abweichung_pruefung: 0.20,       // § 4 Abs. 1 Satz 3
  nd_max_wohnen: 80,               // Anlage 2 A
  nd_max_gewerbe: 60,              // Anlage 2 B a) Geschaefts- und Buerohaeuser
  beleihungsgrenze: 0.60,          // § 14 PfandBG
  kleindarlehen_eur: 600000,       // § 24 Abs. 1 Satz 1
  kleindarlehen_gewerbe_max: 1 / 3, // § 24 Abs. 1 Satz 2
  unterschreitung_erstklassig_pp: 0.5, // § 12 Abs. 5 (nur mit Begruendung im Gutachten, hier nie angewandt)
  baunebenkosten_max: 0.20,        // § 16 Abs. 3 Satz 2 (auf den verminderten Herstellungswert)
  abschlag_video_min: 0.05,        // § 24 Abs. 3 Nr. 5 c)
  abschlag_ohne_innen_min: 0.10,   // § 24 Abs. 3a Nr. 2
});

/* Baunebenkosten, die in den NHK-2010-Kennwerten ENTHALTEN sind (Anlage 4 ImmoWertV, Fussnoten; siehe
   lib/nhk2010.js): Anlage 1 BelWertV rechnet die Instandhaltung auf die Herstellungskosten OHNE sie. */
export function baunebenkostenNhk(objektart) {
  const a = String(objektart || '').toLowerCase();
  if (/wgh|wohn-? ?und gesch|misch/.test(a)) return 0.18;
  if (/mfh|mehrfam/.test(a)) return 0.19;
  return 0.17;
}

/* Kundentext nach Marcels Regel (keine Gedankenstriche, kein Semikolon): dieselbe Umschreibung wie
   DpProfiDaten.satz(). Angewandt auf jeden Text der Rueckgabe, Codes und Zahlen bleiben. */
function kundentext(t) {
  return String(t)
    .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 bis $2')
    .replace(/(\d\s?(?:€|%))\s*[–—]\s*(\d)/g, '$1 bis $2')
    .replace(/\s+[–—]\s+/g, ', ')
    .replace(/\s+-\s+/g, ', ')
    .replace(/;\s*/g, ', ')
    .replace(/,\s*,/g, ',').replace(/,\s*\./g, '.');
}
function sauber(x) {
  if (typeof x === 'string') return kundentext(x);
  if (Array.isArray(x)) return x.map(sauber);
  if (x && typeof x === 'object') { const o = {}; for (const k of Object.keys(x)) o[k] = sauber(x[k]); return o; }
  return x;
}

const n = (x) => (x === null || x === undefined || x === '' ? null : (Number.isFinite(Number(x)) ? Number(x) : null));
const r0 = (x) => Math.round(x);
const r2 = (x) => Math.round(x * 100) / 100;
const de = (x, d = 0) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x, d = 1) => de(x, d) + ' %';

/** Vervielfaeltiger nach § 12 Abs. 1 BelWertV: V = (q^n - 1) / (q^n * z). */
export function vervielfaeltiger(zinsPct, rndJahre) {
  const z = zinsPct / 100, nn = rndJahre;
  if (!(z > 0) || !(nn > 0)) return null;
  const qn = Math.pow(1 + z, nn);
  return (qn - 1) / (qn * z);
}

/** Mindestkapitalisierungszins (§ 12 Abs. 4) fuer 'wohnen' oder 'gewerbe'.
 *  Rangfolge: 1. der von der BaFin bekanntgegebene Satz (das ist der geltende,
 *  weil Satz 2 eine Anpassungsregel mit Schwelle hat - die Rendite allein
 *  bestimmt ihn nicht), 2. aus der Rendite abgeleitet (gerundet + Aufschlag,
 *  im Korridor), 3. ohne beides die Untergrenze des Korridors - gekennzeichnet. */
export function mindestzins(parameter, nutzung) {
  const P = parameter || {};
  const gew = nutzung === 'gewerbe';
  const kor = gew ? BELWERTV.korridor_gewerbe : BELWERTV.korridor_wohnen;
  const auf = gew ? BELWERTV.aufschlag_gewerbe_pp : BELWERTV.aufschlag_wohnen_pp;
  const mz = P.mindestzins || {};
  const rend = P.rendite_30j || {};
  const rPct = n(rend.pct);
  const abgeleitet = rPct != null ? Math.min(kor[1], Math.max(kor[0], Math.round(rPct * 10) / 10 + auf)) : null;
  const bafin = n(gew ? mz.gewerbe_pct : mz.wohnen_pct);
  if (bafin != null) {
    return { pct: bafin, herkunft: 'bafin', gueltig_ab: mz.gueltig_ab || null, quelle: mz.quelle || null,
             rendite_pct: rPct, rendite_datum: rend.datum || null, abgeleitet_pct: abgeleitet,
             text: 'Mindestkapitalisierungszins ' + (gew ? 'Gewerbe' : 'Wohnen') + ' ' + pct(bafin) + ' (§ 12 Abs. 4 BelWertV, von der BaFin bekanntgegeben'
               + (mz.gueltig_ab ? ', gültig seit ' + mz.gueltig_ab : '') + ')' };
  }
  if (abgeleitet != null) {
    return { pct: abgeleitet, herkunft: 'rendite', rendite_pct: rPct, rendite_datum: rend.datum || null, quelle: rend.quelle || null,
             text: 'Mindestkapitalisierungszins ' + pct(abgeleitet) + ' aus der Rendite 30-jähriger Bundesanleihen ' + pct(rPct, 2)
               + (rend.datum ? ' (' + rend.datum + ')' : '') + ' + ' + auf + ' Prozentpunkte, im Korridor ' + pct(kor[0]) + '–' + pct(kor[1])
               + ' - ohne die Anpassungsregel des § 12 Abs. 4 Satz 2, daher nur eine Näherung' };
  }
  return { pct: kor[0], herkunft: 'untergrenze', rendite_pct: null,
           text: 'Kein aktueller Mindestzins hinterlegt: gerechnet mit der Untergrenze des Korridors ' + pct(kor[0])
             + ' (§ 12 Abs. 4 Satz 3). Der geltende Satz kann deutlich höher liegen - der Beleihungswert ist damit eher zu hoch.' };
}

/* ── Eingaben aus dem gespeicherten Bericht (cross_check) ──────────── */
const zeile = (staffel, re) => (Array.isArray(staffel) ? staffel.find((z) => z && re.test(String(z.pos || ''))) : null) || null;
const zw = (staffel, re) => { const z = zeile(staffel, re); return z ? n(z.wert) : null; };

/** Liest aus `data.cross_check` eines Berichts die Groessen, die der Check
 *  braucht. Rechnet nichts neu - nur Umsortieren und Lesen. */
export function eingabenAusBericht(cc, extra) {
  const X = extra || {};
  if (!cc || typeof cc !== 'object') return null;
  /* v6120 · Der Bericht weist nur das fuehrende und das stuetzende Verfahren aus. Die BelWertV verlangt
     Ertrags- UND Sachwert (§ 4 Abs. 1): das dritte, nicht ausgewiesene Verfahren liegt unter intern_verfahren. */
  cc = mitInternenVerfahren(cc);
  const ew = cc.ertragswert || {};
  const sw = cc.sachwert || {};
  const st = Array.isArray(ew.staffel) ? ew.staffel : [];
  const auft = ew.miete_aufteilung || null;
  const marktQm = n(ew.miete_vergleich_qm) ?? n(ew.miete_band && ew.miete_band.angebot_qm) ?? n(ew.miete_qm);
  const reWohnen = zw(st, /^Rohertrag Wohnen/);
  const einheiten = [];
  if (auft && Array.isArray(auft.einheiten) && auft.einheiten.length) {
    auft.einheiten.forEach((e) => {
      const leer = e.herkunft === 'leer_marktueblich' || n(e.ist_qm) == null;
      einheiten.push({ nr: e.nr || null, wfl: n(e.wfl), leer,
        vertrag_jahr: leer ? null : (e.herkunft === 'ist_im_band' && n(e.jahr) != null ? n(e.jahr) : r0(n(e.ist_qm) * n(e.wfl) * 12)),
        ansatz_bericht_jahr: n(e.jahr),
        markt_jahr: (e.band && n(e.band.anker_qm) && n(e.wfl)) ? r0(n(e.band.anker_qm) * n(e.wfl) * 12) : null });   /* v5621 */
    });
  } else if (auft && n(auft.wfl_vermietet) != null) {
    const istQm = n(ew.miete_ist_qm);
    if (n(auft.wfl_vermietet) > 0) einheiten.push({ nr: 'vermietet', wfl: n(auft.wfl_vermietet), leer: false,
      vertrag_jahr: istQm != null ? r0(istQm * n(auft.wfl_vermietet) * 12) : null, ansatz_bericht_jahr: n(auft.jahr_vermietet) });
    if (n(auft.wfl_leer) > 0) einheiten.push({ nr: 'leer', wfl: n(auft.wfl_leer), leer: true, vertrag_jahr: null, ansatz_bericht_jahr: n(auft.jahr_leer) });
  } else if (reWohnen != null && n(ew.miete_qm) > 0) {
    const wfl = r2(reWohnen / (n(ew.miete_qm) * 12));
    const istQm = n(ew.miete_ist_qm);
    einheiten.push({ nr: 'Wohnen', wfl, leer: false, vertrag_jahr: istQm != null ? r0(istQm * wfl * 12) : null, ansatz_bericht_jahr: reWohnen });
  } else if (reWohnen != null) {
    /* aeltere Berichte (vor v1059) fuehren keine Miete je m2: nur der Rohertrag */
    einheiten.push({ nr: 'Wohnen', wfl: null, leer: false, vertrag_jahr: null, ansatz_bericht_jahr: reWohnen });
  }
  const sv = zeile(st, /^Stellpl/);
  const hk = zw(sw.staffel, /^= Herstellungskosten/);
  const awm = zw(sw.staffel, /Alterswertminderung/);
  const aussen = zw(sw.staffel, /Au(ß|ss)enanlagen/);
  const avf = cc.amtlicher_vergleichsfaktor || {};
  const vgl = cc.comparison || {};
  const verf = cc.verfahrenswahl && cc.verfahrenswahl.verfahren;
  /* Vergleichswert nur, wenn amtlich (Vergleichsfaktor des Ausschusses) - ein Wert aus
     Angebotspreisen ist kein Verkehrswert und taugt nicht als Deckel (Baeckerstr. 7, v2630b). */
  /* v2660 · amtlich ist die Zahl, wenn der Bericht sie AUS der amtlichen Grundlage gebildet hat
     (comparison.amtlicher_vergleich, seit v2380: Vergleichsfaktor ODER Immobilienrichtwert, E7).
     Bis hier genuegte avf.verfuegbar - auch ausserhalb des Anwendungsbereichs (dann ist
     vergleichswert_eur der Angebotswert), und der Immobilienrichtwert kam nie durch. */
  const _amtV = vgl.amtlicher_vergleich;
  const vglAmtlich = (vgl.basis === 'kaufpreise' && _amtV && n(_amtV.wert_eur) != null && n(_amtV.wert_eur) === n(vgl.vergleichswert_eur))
    || (!_amtV && vgl.basis !== 'angebote' && !!avf.verfuegbar && avf.fuehrend !== false && !avf.ausserhalb_grenzen);   /* Berichte vor v2380 */
  const wertVon = { ertragswert: n(ew.value_eur), sachwert: n(sw.value_eur), vergleichswert: vglAmtlich ? n(vgl.vergleichswert_eur) : null };
  return {
    objektart: X.objektart || (cc.ref && cc.ref.property_type) || null,
    wohnen: { einheiten, markt_qm: marktQm, rohertrag_bericht_jahr: reWohnen },
    stellplaetze: sv ? { jahr: n(sv.wert), text: sv.pos } : null,
    sonstige_ertraege: zeile(st, /sonstige Ertr/) ? zw(st, /sonstige Ertr/) : null,
    gewerbe: zw(st, /^Rohertrag Gewerbe/) != null
      ? { ansatz_jahr: zw(st, /^Rohertrag Gewerbe/), vertrag_jahr: n(X.gewerbe_vertrag_jahr), anteil_pct: n(cc.gewerbeanteil_pct) } : null,
    bwk: { verwaltung: zw(st, /^Verwaltung/), instandhaltung: zw(st, /^Instandhaltung/), mietausfall: zw(st, /^Mietausfall/),
           summe: n(ew.bwk_pa_eur), rohertrag: n(ew.rohertrag_pa_eur) },
    bodenwert: n(ew.bodenwert_eur) ?? n(sw.bodenwert_eur),
    rnd_jahre: n(ew.restnutzungsdauer_jahre) ?? n(sw.restnutzungsdauer_jahre),
    gnd_jahre: n(ew.gesamtnutzungsdauer_jahre) ?? n(sw.gesamtnutzungsdauer_jahre),
    lzs_pct: n(ew.liegenschaftszins_pct),
    lzs_stufe: ew.liegenschaftszins_stufe || null,
    ertragswert_bericht: n(ew.value_eur),
    sachwert: (sw.available && hk != null && awm != null)
      ? { hk_gebaeude: hk, alterswertminderung: awm, aussenanlagen: aussen || 0,
          gebaeude_sachwert: n(sw.gebaeude_sachwert_eur), bodenwert: n(sw.bodenwert_eur), wert_bericht: n(sw.value_eur),
          /* v7070 · § 4 Abs. 2 Satz 4 BelWertV: der Sachwertfaktor des Berichts ist der Beleg fuer die regionale Marktlage */
          sachwertfaktor: sw.marktangepasst ? n(sw.sachwertfaktor && typeof sw.sachwertfaktor === 'object' ? sw.sachwertfaktor.wert : sw.sachwertfaktor) : null,
          sachwertfaktor_stufe: sw.marktangepasst && sw.sachwertfaktor && typeof sw.sachwertfaktor === 'object' ? (sw.sachwertfaktor.stufe || null) : null } : null,
    vergleichswert: (vglAmtlich && n(vgl.vergleichswert_eur)) ? { wert: n(vgl.vergleichswert_eur), amtlich: true,
      art: (_amtV && _amtV.art) || 'vergleichsfaktor' } : null,
    verkehrswert: (verf && wertVon[verf]) || wertVon.ertragswert || wertVon.sachwert || null,
    verkehrswert_verfahren: (verf && wertVon[verf]) ? verf : (wertVon.ertragswert ? 'ertragswert' : (wertVon.sachwert ? 'sachwert' : null)),
    darlehen: n(X.darlehen),
    eigennutzung: X.eigennutzung === true,   /* v5130 KK6 · § 4 Abs. 2, siehe eigennutzungWeg() */
    erbbaurecht: erbbauAusBericht(cc),       /* v6950 · Marktwert des Beleihungsobjekts ist der Wert des Erbbaurechts */
  };
}

/* v6950 · ERBBAURECHT (gemessen 08.12.2026, Habighorst 17, Bericht 704): Beleihungsobjekt ist das Erbbaurecht, nicht
   das Grundstück. Der Bericht rechnet Ertrags-, Sach- und Vergleichswert wie Volleigentum und daneben den Wert des
   Erbbaurechts (§ 50 ImmoWertV, cross_check.erbbaurecht.erbbaurechtswert). Bis hier deckelte der Check auf den Wert
   bei Volleigentum (431.614 €) statt auf den Wert des Erbbaurechts (413.168 €): der Beleihungswert lag über dem
   Marktwert des Pfandobjekts (§ 16 Abs. 2 Satz 3 PfandBG). Nur ein gerechneter Erbbaurechtswert zaehlt, kein Wert = null. */
/* v7070 · § 21 BelWertV (Wortlaut gelesen 08.12.2026): „Bei der Beleihung von Erbbaurechten ist die Restlaufzeit des
   Erbbaurechts zu berücksichtigen“, Einschraenkungen durch angemessene Abschlaege, im Gutachten darzulegen, ob und wie
   lange das Erbbaurecht verwertbar ist, unter Einbeziehung der Entschaedigung bei Ablauf. Beleihungsobjekt ist das
   Erbbaurecht: der Boden gehoert dem Grundstueckseigentuemer. Bis v6950 setzte der Sachwert nach BelWertV trotzdem den
   VOLLEN Bodenwert an (Habighorst 17, Bericht 705: 89.643 €), nur der Deckel auf den Erbbaurechtswert fing das ab.
   Jetzt dieselben Teile wie der Rechenweg § 50 ImmoWertV des Berichts: Bodenwert raus, Bodenwertanteil des
   Erbbaurechts (Barwert des Zinsvorteils, negativ bei Nachteil) rein, Gebaeude bei Ablauf ohne Entschaedigung raus.
   Vorlaeufige Erbbaurechte (ohne Restlaufzeit) haben keine Teile: dann nur der Deckel, wie bisher. */
function erbbauAusBericht(cc) {
  const e = cc && cc.erbbaurecht;
  if (!e || e.ok !== true) return null;
  const w = n(e.erbbaurechtswert);
  if (!(w != null && w > 0)) return null;
  const t = e.teile || {}, a = e.annahmen || {};
  const bw = n(t.bodenwert), zv = n(t.zinsvorteil), hf = n(t.heimfallabschlag);
  const teile = (!e.vorlaeufig && bw != null && zv != null && n(a.restlaufzeit) > 0) ? {
    bodenwert: bw, zinsvorteil: zv, heimfall: hf || 0,
    zins_angemessen_jahr: n(t.zinsAngemessenEur), zins_vertrag_jahr: n(t.zinsVertragEur),
    barwertfaktor: n(t.barwertfaktor), restlaufzeit: n(a.restlaufzeit), kapitalzins_pct: n(a.kapitalzins),
    zinssatz_angemessen_pct: n(a.zinssatzAngemessen), entschaedigung_pct: n(a.entschaedigungPct),
    gebaeude_bei_ablauf: n(t.gebaeuderestwertBeiAblauf) || 0 } : null;
  return { wert: w, volleigentum: n(e.volleigentum_eur), teile };
}
/* Korrektur fuer das Erbbaurecht wie im Rechenweg § 50: minus Bodenwert, plus Bodenwertanteil, minus Gebaeude bei Ablauf */
function erbbauKorrektur(et) { return et ? -et.bodenwert + et.zinsvorteil - (et.heimfall || 0) : 0; }

const ERKLAERUNGEN = Object.freeze({
  beleihungswert: 'Der Wert, den eine Bank einer Immobilie auf lange Sicht sicher zutraut - vorsichtiger als der Verkehrswert, weil er auch in schwächeren Marktphasen halten soll (§ 3 BelWertV).',
  nachhaltige_miete: 'Die Miete, die dauerhaft jeder Eigentümer erzielen kann. Liegt die vereinbarte Miete darunter, zählt die vereinbarte (§ 10 Abs. 1). Liegt sie darüber, zählt nur die nachhaltige.',
  bewirtschaftungskosten: 'Verwaltung, Instandhaltung und Mietausfallwagnis - zusammen mindestens 15 % des Rohertrags (§ 11 Abs. 2).',
  kapitalisierungszins: 'Der Zins, mit dem die Bank die Erträge in einen Wert umrechnet. Er darf eine Untergrenze nicht unterschreiten, die die BaFin aus der Rendite 30-jähriger Bundesanleihen festlegt (§ 12 Abs. 4).',
  sicherheitsabschlag: 'Abschlag von mindestens 10 % auf den Herstellungswert, damit der Wert auch sinkende Baupreise übersteht (§ 16 Abs. 2). Beim Vergleichswert ebenfalls mindestens 10 % (§ 19 Abs. 1).',
  beleihungsauslauf: 'Darlehen geteilt durch Beleihungswert. Bis 60 % des Beleihungswerts ist ein Darlehen pfandbrieffähig (§ 14 PfandBG). Darüber verlangen Banken meist einen Zinsaufschlag.',
  kleindarlehen: 'Bis 600.000 € Darlehen (alle Vorlasten eingerechnet) darf die Bank bei Wohnobjekten statt eines Gutachtens eine vereinfachte Wertermittlung verwenden (§ 24 BelWertV). Rechnen muss sie trotzdem nach der Verordnung. Besichtigt sie nur per Video, zieht sie mindestens 5 % ab (§ 24 Abs. 3 Nr. 5), verzichtet sie auf die Innenbesichtigung eines Objekts, das älter als zehn Jahre ist, mindestens 10 % (§ 24 Abs. 3a).',
  restnutzungsdauer: 'Die Jahre, in denen das Gebäude noch wirtschaftlich genutzt werden kann. Höchstens 80 Jahre bei Wohnhäusern, 60 Jahre bei Geschäfts- und Bürohäusern (§ 12 Abs. 2, Anlage 2).',
});

/** § 16 Abs. 2: Sachwert mit Sicherheitsabschlag auf die Herstellungskosten. */
export function sachwertBel(sw, bwFallback, opt) {
  if (!sw || !(n(sw.hk_gebaeude) > 0)) return null;
  const O = opt || {};
  const et = O.erbbau || null;   /* v7070 · Teile des Erbbaurechts (erbbauAusBericht().teile) */
  const hkv = n(sw.hk_gebaeude), awm = n(sw.alterswertminderung) || 0;
  const altersfaktor = (hkv + awm) / hkv;
  const hkBel = hkv * (1 - BELWERTV.sicherheitsabschlag_hk);
  const gebBel = hkBel * altersfaktor;
  const rest = Math.max(0, (n(sw.gebaeude_sachwert) || 0) - (hkv + awm) - (n(sw.aussenanlagen) || 0)); // z. B. Garage
  /* v6850 · § 16 Abs. 1 Satz 4: Aussenanlagen hoechstens 5 % „des Herstellungswerts“ - das ist der Wert nach
     Abs. 1, VOR dem Sicherheitsabschlag des Abs. 2. Der Bericht fuehrt die Aussenanlagen gealtert (Prozent vom
     Gebaeudesachwert), also wird gegen den gealterten Herstellungswert verglichen. Bis v6849 stand hier der
     schon um 10 % gekuerzte Wert, die Grenze lag 10 % zu niedrig. */
  const aussenBericht = n(sw.aussenanlagen) || 0;
  const aussenGrenze = BELWERTV.aussenanlagen_max * hkv * altersfaktor;
  const aussen = Math.min(aussenBericht, aussenGrenze);
  const bwS = n(sw.bodenwert) ?? n(bwFallback) ?? 0;
  const restBel = rest * (1 - BELWERTV.sicherheitsabschlag_hk);
  const bodenTeil = et ? et.zinsvorteil - (et.heimfall || 0) : bwS;
  const wertVor = r0(gebBel + restBel + aussen + bodenTeil);
  /* v7070 · § 4 Abs. 2 Satz 4 BelWertV: „Bei der Ableitung des Beleihungswerts aus dem Sachwert ist regelmäßig zu prüfen,
     ob aufgrund der Merkmale des Objekts und der regionalen Marktgegebenheiten unter besonderer Berücksichtigung der
     Nachhaltigkeit ein Abschlag vom Sachwert erforderlich ist.“ Die BelWertV kennt keinen Sachwertfaktor, ihr Sicherheits-
     abschlag (§ 16 Abs. 2) trifft nur den Herstellungswert. Zahlt der Markt laut Gutachterausschuss weniger als den
     Sachwert (Sachwertfaktor unter 1), ist der Abschlag erforderlich, angesetzt in Hoehe des Faktors. Nur wenn der
     Beleihungswert aus dem Sachwert abgeleitet wird (O.marktabschlag), nie als Zuschlag. Gemessen an Habighorst 17,
     Bericht 705: ohne ihn 424.090 € Sachwert nach BelWertV gegen 415.011 € Verkehrswert. */
  const swf = n(sw.sachwertfaktor);
  const markt = O.marktabschlag === true && swf != null && swf > 0 && swf < 1;
  const wert = markt ? r0(wertVor * swf) : wertVor;
  /* Rechenweg mit Fundstelle (Zeilenformat wie die Staffeln des Berichts: pos, detail, wert | faktor, summe) */
  const zeilen = [], fund = [];
  const z = (pos, wertZ, detail, f, extra) => { zeilen.push(Object.assign({ pos, wert: wertZ, detail: detail || '' }, extra || {})); fund.push(f || ''); };
  z('Herstellungswert des Gebäudes, neu', r0(hkv), 'Herstellungskosten aus dem Sachwert des Berichts (NHK 2010 je m² Bruttogrundfläche × Fläche × Baupreisindex), vor Alterswertminderung. Ausgangswert der Bank, nicht der Wert des Hauses', '§ 16 Abs. 1 BelWertV');
  z('− Sicherheitsabschlag ' + de(BELWERTV.sicherheitsabschlag_hk * 100) + ' %', r0(hkv - hkBel), 'Mindestabschlag wegen möglicher Baupreissenkungen', '§ 16 Abs. 2 BelWertV');
  z('= verminderter Herstellungswert', r0(hkBel), '', '§ 16 Abs. 2 BelWertV', { summe: true });
  z('× Alterswertminderungsfaktor', null, 'Restnutzungsdauer zu Gesamtnutzungsdauer, wie im Bericht', '§ 17 Abs. 1 BelWertV', { faktor: Math.round(altersfaktor * 1000) / 1000 });
  z('= Wert der baulichen Anlage', r0(gebBel), '', '§ 14 Satz 2 BelWertV', { summe: true });
  if (rest > 0) z('+ Garage und sonstige Anlagen', r0(restBel), 'aus dem Bericht, ebenfalls um ' + de(BELWERTV.sicherheitsabschlag_hk * 100) + ' % gekürzt', '§ 16 Abs. 2 BelWertV');
  if (aussenBericht > 0) z('+ Außenanlagen', r0(aussen), aussen < aussenBericht
    ? 'auf höchstens ' + de(BELWERTV.aussenanlagen_max * 100) + ' % des Herstellungswerts begrenzt (Bericht ' + de(r0(aussenBericht)) + ' €)'
    : 'wie im Bericht, unter der Grenze von ' + de(BELWERTV.aussenanlagen_max * 100) + ' % des Herstellungswerts', '§ 16 Abs. 1 Satz 4 BelWertV');
  if (et) {
    z('+ Bodenwertanteil des Erbbaurechts', r0(et.zinsvorteil), 'Bodenwert ' + de(r0(et.bodenwert)) + ' € gehört dem Grundstückseigentümer und ist nicht angesetzt. Angesetzt ist nur der Vorteil aus dem Erbbauzins wie im Rechenweg Erbbaurecht'
      + (et.zins_angemessen_jahr != null && et.zins_vertrag_jahr != null && et.barwertfaktor != null
        ? ': (' + de(r0(et.zins_angemessen_jahr)) + ' € angemessen minus ' + de(r0(et.zins_vertrag_jahr)) + ' € vertraglich) × Barwertfaktor ' + de(et.barwertfaktor, 2) : ''),
      '§ 21 BelWertV, § 50 ImmoWertV');
    if (et.heimfall > 0) z('− Gebäude bei Ablauf ohne Entschädigung', r0(et.heimfall), 'das Gebäude überlebt den Vertrag, abgezinst wie im Rechenweg Erbbaurecht', '§ 21 BelWertV');
  } else z('+ Bodenwert', r0(bwS), 'wie im Bericht', '§ 14 Satz 1, § 15 BelWertV');
  if (markt) {
    z('= Sachwert vor Marktabschlag', wertVor, '', '§ 14 BelWertV', { summe: true });
    z('− Abschlag für die regionale Marktlage', wertVor - wert, 'der Gutachterausschuss belegt mit dem Sachwertfaktor ' + de(swf, 3) + ', dass der Markt hier weniger als den Sachwert zahlt. Abschlag ' + pct((1 - swf) * 100) + ' in derselben Höhe', '§ 4 Abs. 2 Satz 4 BelWertV');
  }
  z(et ? '= Sachwert des Erbbaurechts nach BelWertV' : '= Sachwert nach BelWertV', wert, '', markt ? '§ 4 Abs. 2, § 14 BelWertV' : '§ 14 BelWertV', { summe: true });
  return { wert_vor_marktabschlag: wertVor, marktabschlag: markt ? wertVor - wert : 0, marktabschlag_faktor: markt ? swf : null,
    sachwertfaktor_bericht: swf, erbbau: et ? { bodenwertanteil: r0(et.zinsvorteil), heimfall: r0(et.heimfall || 0), bodenwert_nicht_angesetzt: r0(et.bodenwert) } : null, herstellungskosten: r0(hkv), sicherheitsabschlag: r0(hkv - hkBel), sicherheitsabschlag_pct: BELWERTV.sicherheitsabschlag_hk * 100, herstellungswert_vermindert: r0(hkBel),
    altersfaktor: Math.round(altersfaktor * 1000) / 1000, gebaeude: r0(gebBel), sonstige_anlagen: r0(restBel),
    aussenanlagen: r0(aussen), aussenanlagen_bericht: r0(aussenBericht), aussenanlagen_grenze: r0(aussenGrenze), bodenwert: r0(bwS), wert, sachwert_bericht: n(sw.wert_bericht),
    rechenweg: { zeilen, fundstellen: fund } };
}

/* § 19 Abs. 1 Satz 2: Vergleichswert mit Sicherheitsabschlag, als Rechenweg */
function vergleichBel(vgl, et) {
  const a0 = vgl && n(vgl.wert);
  if (a0 == null) return null;
  /* v7070 · die Vergleichspreise sind Volleigentum: im Erbbaurecht erst die Korrektur des Rechenwegs § 50 (§ 21 BelWertV) */
  const korr = et ? r0(erbbauKorrektur(et)) : 0;
  const a = a0 + korr;
  const wert = r0(a * (1 - BELWERTV.sicherheitsabschlag_vergleich));
  const zeilen = [{ pos: 'Vergleichswert des Berichts (amtliche Grundlage)', wert: r0(a0), detail: (vgl.art === 'immobilienrichtwert' ? 'aus dem Immobilienrichtwert des Gutachterausschusses' : 'aus dem Vergleichsfaktor des Gutachterausschusses') + (et ? ', bei Volleigentum' : '') }];
  const fund = ['§ 19 Abs. 1 Satz 1 BelWertV'];
  if (et) {
    zeilen.push({ pos: '− Abschlag für das Erbbaurecht', wert: -korr, detail: 'Bodenwert ' + de(r0(et.bodenwert)) + ' € minus Bodenwertanteil ' + de(r0(et.zinsvorteil)) + ' €' + (et.heimfall > 0 ? ' plus Gebäude bei Ablauf ' + de(r0(et.heimfall)) + ' €' : '') + ', wie im Rechenweg Erbbaurecht' });
    fund.push('§ 21 BelWertV, § 50 ImmoWertV');
    zeilen.push({ pos: '= Vergleichswert im Erbbaurecht', wert: r0(a), detail: '', summe: true }); fund.push('');
  }
  zeilen.push({ pos: '− Sicherheitsabschlag ' + de(BELWERTV.sicherheitsabschlag_vergleich * 100) + ' %', wert: r0(a - wert), detail: 'Mindestabschlag' }); fund.push('§ 19 Abs. 1 Satz 2 BelWertV');
  zeilen.push({ pos: '= Vergleichswert nach BelWertV', wert, detail: '', summe: true }); fund.push('§ 19 Abs. 1 BelWertV');
  return { wert, ausgang: a0, erbbau_abschlag: et ? -korr : null, sicherheitsabschlag_pct: BELWERTV.sicherheitsabschlag_vergleich * 100,
    rechenweg: { zeilen, fundstellen: fund } };
}

/* Ergebnis als Rechenweg: maßgeblicher Wert, Kontrolle, Deckel, Rundung */
function ergebnisWeg(start, startPos, startFund, kontroll, vw, wertG) {
  const zeilen = [], fund = [];
  /* der Kontrollwert steht als Erlaeuterung am maßgeblichen Wert, nicht als Rechenzeile (er wird nicht addiert) */
  const kText = kontroll ? 'Kontrolle ' + (kontroll.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert') + ' nach BelWertV ' + de(r0(kontroll.wert)) + ' €'
    + (kontroll.abweichung_pct != null ? (kontroll.abweichung_pct >= 0 ? ', ' + de(kontroll.abweichung_pct, 1) + ' % darüber' : ', ' + de(-kontroll.abweichung_pct, 1) + ' % darunter') : '')
    + (kontroll.besondere_pruefung ? '. Mehr als 20 % darunter: die Bank prüft Miete und Zins besonders (§ 4 Abs. 1 Satz 3)' : '') : '';
  zeilen.push({ pos: startPos, wert: r0(start), detail: kText }); fund.push(startFund);
  let lauf = start;
  if (vw != null && start > vw) {
    zeilen.push({ pos: '− Begrenzung auf den Verkehrswert des Berichts', wert: r0(start - vw), detail: 'der Beleihungswert darf den Marktwert nicht übersteigen' });
    fund.push('§ 16 Abs. 2 Satz 3 PfandBG'); lauf = vw;
  }
  if (lauf - wertG >= 1) { zeilen.push({ pos: '− Abrundung auf volle 1.000 €', wert: r0(lauf - wertG), detail: '' }); fund.push(''); }
  zeilen.push({ pos: '= Beleihungswert, indikativ', wert: wertG, detail: 'keine Beleihungswertermittlung durch die Bank', summe: true });
  fund.push('§ 3, § 4 BelWertV');
  return { zeilen, fundstellen: fund };
}

/* § 4 Abs. 2: bei EZFH und Wohnungseigentum darf sich der Beleihungswert am
   Sach- oder Vergleichswert orientieren - nur bei zweifelsfreier Eignung zur
   Eigennutzung. Ohne Ertragswert zeigen wir genau das, gekennzeichnet. */
function ohneErtragswert(E, out, grund) {
  const art = String(E.objektart || '').toLowerCase();
  const ezfhEtw = /efh|zfh|einfamil|zweifamil|dhh|doppel|reihen|\brh\b|etw|wohnung/.test(art);
  const et = (E.erbbaurecht && E.erbbaurecht.teile) || null;   /* v7070 · § 21 */
  const sw = sachwertBel(E.sachwert, E.bodenwert, { erbbau: et, marktabschlag: true });
  const vgO = vergleichBel(E.vergleichswert, et);
  const vg = vgO ? vgO.wert : null;
  const k = vg != null ? { art: 'vergleichswert', wert: vg } : (sw ? { art: 'sachwert', wert: sw.wert } : null);
  if (!ezfhEtw || !k) { out.grund = grund + ' - ohne Ertragswert des Marktberichts (Stufe 3) ist kein Check möglich.'; return out; }
  let wert = k.wert; const vw = n(E.verkehrswert);
  if (vw != null && wert > vw) wert = vw;
  out.hinweise.push('Kein Ertragswert: bei Ein-/Zweifamilienhäusern und Eigentumswohnungen darf sich die Bank am '
    + (k.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert') + ' orientieren - aber nur, wenn das Objekt zweifelsfrei zur Eigennutzung taugt und dauerhaft nachgefragt wird (§ 4 Abs. 2 BelWertV). Ist es vermietet, zieht die Bank dafür noch etwas ab.');
  if (k.art === 'sachwert') sachwertErklaerung(sw, out.hinweise);
  if (et) erbbauHinweise(et, out.hinweise);
  const bwG = Math.floor(wert / 1000) * 1000;
  Object.assign(out, { verfuegbar: true, beleihungswert: bwG, basis: k.art + '_4_2',
    verkehrswert: vw, verkehrswert_verfahren: E.verkehrswert_verfahren || null, verhaeltnis_zum_verkehrswert_pct: vw ? r2(bwG / vw * 100) : null, sachwert: sw, vergleichswert: vgO, ertragswert: null,
    rechenweg: { ertrag: null, sach: sw ? sw.rechenweg : null, vergleich: vgO ? vgO.rechenweg : null,
      ergebnis: ergebnisWeg(k.wert, (k.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert') + ' nach BelWertV (maßgeblich ohne Ertragswert)', '§ 4 Abs. 2 BelWertV', null, vw, bwG) } });
  return out;
}

/* v7070 · Marcel 08.12.2026: „warum kommt man beim Sachwert nach BelWertV auf 424.000 €, obwohl wir oben einen geringeren
   Sachwert hatten?“ Die Antwort steht im Bericht, sobald der Sachwert nach BelWertV ohne Marktabschlag ueber dem
   marktangepassten Sachwert des Berichts laege. */
function sachwertErklaerung(sw, hinweise) {
  if (!sw || !(n(sw.sachwert_bericht) > 0)) return;
  const f = n(sw.sachwertfaktor_bericht);
  if (!(f > 0 && f < 1) || !(sw.marktabschlag > 0)) return;
  const sb = r0(n(sw.sachwert_bericht)), vor = sw.wert_vor_marktabschlag;
  hinweise.push('Warum der Sachwert nach BelWertV ohne Marktabschlag über dem Sachwert des Berichts liegen kann: Der Bericht passt den ganzen vorläufigen Sachwert mit dem Sachwertfaktor '
    + de(f, 3) + ' an den Markt an, das sind ' + pct((1 - f) * 100) + ' weniger auf Gebäude, Außenanlagen und Boden. Die Verordnung kennt keinen Sachwertfaktor. '
    + 'Ihr Sicherheitsabschlag von mindestens 10 % trifft nur den Herstellungswert des Gebäudes (§ 16 Abs. 2), dazu begrenzt sie die Außenanlagen auf 5 % (§ 16 Abs. 1 Satz 4). '
    + 'Ohne einen Abschlag für die Marktlage läge der Sachwert nach BelWertV hier bei ' + de(vor) + ' €, '
    + (vor > sb ? 'also über dem Sachwert des Berichts (' + de(sb) + ' €). ' : 'nur ' + pct((sb - vor) / sb * 100) + ' unter dem Sachwert des Berichts (' + de(sb) + ' €). ')
    + 'Deshalb verlangt die Verordnung zu prüfen, ob die regionale Marktlage einen Abschlag vom Sachwert erfordert (§ 4 Abs. 2 Satz 4). Der Sachwertfaktor unter 1 belegt das, '
    + 'angesetzt ist der Abschlag in derselben Höhe. Über dem Marktwert darf der Beleihungswert ohnehin nie liegen (§ 16 Abs. 2 Satz 3 PfandBG).');
}
/* v7070 · § 21 BelWertV und § 13 Abs. 2 PfandBG: was die Bank am Erbbaurecht selbst prueft */
function erbbauHinweise(et, hinweise) {
  const rlz = n(et.restlaufzeit);
  hinweise.push('Erbbaurecht: Im Sachwert und im Vergleichswert ist der Bodenwert (' + de(r0(et.bodenwert)) + ' €) nicht angesetzt, weil der Boden dem Grundstückseigentümer gehört. '
    + (et.zinsvorteil >= 0
      ? 'Angesetzt ist nur der Bodenwertanteil des Erbbaurechts (' + de(r0(et.zinsvorteil)) + ' €), also der Vorteil aus einem Erbbauzins unter dem angemessenen'
      : 'Abgezogen ist der Nachteil aus einem Erbbauzins über dem angemessenen (' + de(r0(-et.zinsvorteil)) + ' €)')
    + (et.heimfall > 0 ? ', und das Gebäude bei Ablauf ohne Entschädigung ist abgezogen' : '') + ' (§ 21 BelWertV).');
  if (rlz > 0) hinweise.push('Restlaufzeit ' + de(rlz) + ' Jahre: Pfandbrieffähig ist das Darlehen nur, wenn die planmäßige Tilgung spätestens zehn Jahre vor Ablauf endet, hier also nach höchstens '
    + de(Math.max(0, rlz - 10)) + ' Jahren (§ 13 Abs. 2 PfandBG). Die Bank prüft außerdem im Erbbaurechtsvertrag, ob der Grundstückseigentümer der Belastung zustimmen muss (§ 5 ErbbauRG), '
    + 'die Entschädigung bei Ablauf und den Heimfall, und kann dafür weitere Abschläge ansetzen (§ 21 BelWertV).');
}

/** Beleihungsauslauf und Kleindarlehen (§ 14 PfandBG, § 24 BelWertV), fuer Ertrags- und Eigennutzungsweg gleich. */
function auslaufUndKlein(darlehen, wertG, anteilGew) {
  const darl = n(darlehen);
  const auslauf = (darl != null && darl > 0 && wertG > 0) ? {
    darlehen: r0(darl), auslauf_pct: r2(darl / wertG * 100),
    grenze_60_eur: r0(wertG * BELWERTV.beleihungsgrenze),
    ueber_60: darl > wertG * BELWERTV.beleihungsgrenze,
    text: 'Beleihungsauslauf ' + pct(darl / wertG * 100) + ' (Darlehen ' + de(darl) + ' € / Beleihungswert ' + de(wertG) + ' €). '
      + (darl > wertG * BELWERTV.beleihungsgrenze ? 'Über der 60-%-Grenze des § 14 PfandBG (' + de(r0(wertG * 0.6)) + ' €) - der Teil darüber ist nicht pfandbrieffähig, gilt bei der Bank also nicht als erstrangiger Realkredit.' : 'Innerhalb der 60-%-Grenze des § 14 PfandBG.'),
  } : null;
  const klein = darl != null && darl > 0 ? {
    moeglich: darl <= BELWERTV.kleindarlehen_eur && anteilGew <= BELWERTV.kleindarlehen_gewerbe_max,
    text: (darl <= BELWERTV.kleindarlehen_eur && anteilGew <= BELWERTV.kleindarlehen_gewerbe_max)
      ? 'Darlehen bis 600.000 €: die Bank darf eine vereinfachte Wertermittlung statt eines Gutachtens verwenden (§ 24 BelWertV), sofern keine weiteren Vorlasten bestehen.'
      : (darl > BELWERTV.kleindarlehen_eur ? 'Darlehen über 600.000 €: die Bank braucht ein Beleihungswertgutachten (§ 5 BelWertV).' : 'Gewerbeanteil über einem Drittel des Rohertrags: keine vereinfachte Wertermittlung nach § 24.'),
  } : null;
  return { auslauf, klein };
}

/* v5130 KK6 · § 4 Abs. 2 BelWertV bei EIGENNUTZUNG (Marcel 26.11.2026, Eigennutzer-Check „Haus-Check“).
   Ein selbst genutztes Ein-/Zweifamilienhaus oder eine selbst genutzte Wohnung hat keinen Mietertrag. Der Ertragsweg
   mit der fiktiven Miete und dem Mindestzins (5,5 %) unterschaetzt dann den Wert grob (gemessen an Bericht 553:
   Ertragsweg 130.000 € gegen Sachwert 410.245 €). Deshalb fuehrt hier, sobald die Eigennutzung angegeben ist:
     Haus (EFH, ZFH, DHH, RH, „haus“):  Sachwert nach § 16 (Sicherheitsabschlag auf die Herstellungskosten),
                                       ohne Sachwert der amtliche Vergleichswert nach § 19.
     Wohnung (ETW):                     amtlicher Vergleichswert nach § 19 (mit Abschlag), ohne ihn der Sachwert.
   Der jeweils andere Wert laeuft als Kontrollwert mit. Gedeckelt auf den Verkehrswert (§ 16 Abs. 2 PfandBG).
   Kein Sach- und kein Vergleichswert: dann der normale Ertragsweg (Rueckgabe null). MFH und Gewerbe nie. */
const EIGEN_HAUS = /^(efh|zfh|dhh|rh|haus)$|einfamil|zweifamil|doppel|reihen/;
const EIGEN_ETW = /^etw$|wohnung|eigentumsw/;
export function eigennutzungsBasis(objektart) {
  const a = String(objektart || '').toLowerCase().trim();
  if (EIGEN_ETW.test(a)) return 'etw';
  if (EIGEN_HAUS.test(a)) return 'haus';
  return null;
}
function eigennutzungWeg(E, out) {
  const typ = eigennutzungsBasis(E.objektart);
  if (!typ) return null;
  const et = (E.erbbaurecht && E.erbbaurecht.teile) || null;   /* v7070 · § 21 */
  const sw = sachwertBel(E.sachwert, E.bodenwert, { erbbau: et, marktabschlag: true });
  const vgO = vergleichBel(E.vergleichswert, et);
  const vg = vgO ? vgO.wert : null;
  const kSw = sw ? { art: 'sachwert', wert: sw.wert } : null;
  const kVg = vg != null ? { art: 'vergleichswert', wert: vg } : null;
  const fuehrt = typ === 'haus' ? (kSw || kVg) : (kVg || kSw);
  if (!fuehrt) return null;
  const kontroll = fuehrt === kSw ? kVg : kSw;
  let wert = fuehrt.wert;
  const vw = n(E.verkehrswert);
  const name = fuehrt.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert';
  out.hinweise.push('Selbst genutzt: bei ' + (typ === 'haus' ? 'Ein- und Zweifamilienhäusern' : 'Eigentumswohnungen') + ' darf sich die Bank am '
    + name + ' orientieren, wenn das Objekt zweifelsfrei zur Eigennutzung taugt und dauerhaft nachgefragt wird (§ 4 Abs. 2 BelWertV). '
    + (fuehrt.art === 'sachwert' ? 'Angesetzt mit 10 % Sicherheitsabschlag auf die Herstellungskosten (§ 16 Abs. 2)'
      + (sw && sw.marktabschlag > 0 ? ' und dem Abschlag für die regionale Marktlage in Höhe des Sachwertfaktors (§ 4 Abs. 2 Satz 4).' : '.')
      : 'Angesetzt mit Sicherheitsabschlag auf den amtlichen Vergleichswert (§ 19).'));
  if (fuehrt.art === 'sachwert') sachwertErklaerung(sw, out.hinweise);
  if (et) erbbauHinweise(et, out.hinweise);
  if (vw != null && wert > vw) { wert = vw; out.hinweise.push('Gedeckelt auf den Verkehrswert des Berichts (' + de(vw) + ' €), der Beleihungswert darf den Marktwert nicht übersteigen (§ 16 Abs. 2 PfandBG).'); }
  const bwG = Math.floor(wert / 1000) * 1000;
  const { auslauf, klein } = auslaufUndKlein(E.darlehen, bwG, 0);
  const kon = kontroll ? { art: kontroll.art, wert: kontroll.wert, abweichung_pct: r2((kontroll.wert - fuehrt.wert) / fuehrt.wert * 100), besondere_pruefung: false } : null;
  Object.assign(out, { verfuegbar: true, eigennutzung: true, beleihungswert: bwG, basis: fuehrt.art + '_4_2',
    verkehrswert: vw, verkehrswert_verfahren: E.verkehrswert_verfahren || null, verhaeltnis_zum_verkehrswert_pct: vw ? r2(bwG / vw * 100) : null,
    sachwert: sw, vergleichswert: vgO, ertragswert: null,
    kontrolle: kon,
    auslauf, kleindarlehen: klein,
    rechenweg: { ertrag: null, sach: sw ? sw.rechenweg : null, vergleich: vgO ? vgO.rechenweg : null,
      ergebnis: ergebnisWeg(fuehrt.wert, name + ' nach BelWertV (maßgeblich bei Eigennutzung)', '§ 4 Abs. 2 BelWertV', kon, vw, bwG) } });
  return out;
}

/** Der Check. eingaben aus eingabenAusBericht(), parameter aus der Konfiguration. */
export function beleihungswert(eingaben, parameter) {
  /* v6850 · jeder Text der Rueckgabe als Kundentext (ohne Gedankenstrich und Semikolon) */
  /* v6950 · Erbbaurecht: der Deckel ist der Wert des Erbbaurechts, wenn er unter dem Verkehrswert liegt (alle Wege
     deckeln ueber E.verkehrswert, deshalb wird nur dieser eine Eingang getauscht und die Texte danach benannt). */
  const E = eingaben || {};
  const erb = E.erbbaurecht && n(E.erbbaurecht.wert) > 0 ? E.erbbaurecht : null;
  const vwVoll = n(E.verkehrswert);
  if (!erb || (vwVoll != null && erb.wert >= vwVoll)) return sauber(_beleihungswert(E, parameter));
  const out = _beleihungswert(Object.assign({}, E, { verkehrswert: erb.wert }), parameter);
  const BEG_ALT = '− Begrenzung auf den Verkehrswert des Berichts';
  const zeilen = out.rechenweg && out.rechenweg.ergebnis && out.rechenweg.ergebnis.zeilen;
  if (Array.isArray(zeilen)) zeilen.forEach((z) => { if (z && z.pos === BEG_ALT) { z.pos = '− Begrenzung auf den Wert des Erbbaurechts laut Bericht'; z.detail = 'Beleihungsobjekt ist das Erbbaurecht, der Beleihungswert darf seinen Marktwert nicht übersteigen'; } });
  out.hinweise = (out.hinweise || []).map((h) => String(h).replace(/^Gedeckelt auf den Verkehrswert des Berichts \(/, 'Gedeckelt auf den Wert des Erbbaurechts laut Bericht ('));
  out.hinweise.push('Erbbaurecht: Beleihungsobjekt ist das Erbbaurecht, nicht das Grundstück. Begrenzt wird deshalb auf den Wert des Erbbaurechts laut Bericht ('
    + de(r0(erb.wert)) + ' €' + (vwVoll != null ? ', bei Volleigentum ' + de(r0(vwVoll)) + ' €' : '') + ', § 16 Abs. 2 Satz 3 PfandBG). '
    + (erb.teile ? 'Wie der Bodenwert dabei behandelt ist, steht in den Hinweisen zum Erbbaurecht.' : 'Restlaufzeit, Erbbauzins und Heimfall prüft die Bank im Vertrag.'));
  out.erbbaurecht = { wert: r0(erb.wert), volleigentum: vwVoll != null ? r0(vwVoll) : null, deckel: true };
  /* die Anzeigen sagen „… % des Verkehrswerts (Verfahren, Betrag)“: dort bleibt der Verkehrswert des Berichts stehen */
  if (out.verfuegbar && vwVoll != null) { out.verkehrswert = vwVoll; out.verhaeltnis_zum_verkehrswert_pct = vwVoll > 0 && n(out.beleihungswert) != null ? r2(out.beleihungswert / vwVoll * 100) : null; }
  return sauber(out);
}
function _beleihungswert(eingaben, parameter) {
  const E = eingaben || {};
  const hinweise = [];
  const out = { version: VERSION, verfuegbar: false, indikativ: true,
    kennzeichnung: 'Indikativer Beleihungswert-Check nach BelWertV - kein Beleihungswertgutachten nach § 5 BelWertV und keine Festsetzung durch die Bank.',
    erklaerungen: ERKLAERUNGEN, hinweise };
  if (E.eigennutzung === true) { const eig = eigennutzungWeg(E, out); if (eig) return eig; }   /* v5130 KK6 · § 4 Abs. 2 */
  const rnd = n(E.rnd_jahre), bw = n(E.bodenwert);
  /* v7070 · § 21 BelWertV: im Erbbaurecht gehoert der Boden dem Grundstueckseigentuemer. Im Ertragswert steht dann statt
     der Bodenwertverzinsung der vertragliche Erbbauzins, kapitalisiert hoechstens ueber die Restlaufzeit, und kein Bodenwert. */
  const et = (E.erbbaurecht && E.erbbaurecht.teile) || null;
  const W = E.wohnen || { einheiten: [] };

  /* ── § 10 Rohertrag: je Einheit min(Vertragsmiete, nachhaltige Miete) ── */
  const marktQm = n(W.markt_qm);
  let reWohnen = 0, vertragFehlt = 0, leerN = 0, overN = 0, underN = 0;
  const einh = (W.einheiten || []).map((e) => {
    const wfl = n(e.wfl) || 0;
    /* v5621 · je Wohnung IHRE Vergleichsmiete (Mietspiegel-Zelle nach Groesse, v3343), nicht eine Zahl fuer alle:
       bis hier wurden 53-m²-Wohnungen an der Zelle der 110-m²-Wohnung gedeckelt (6,56 statt 7,17 €/m²). */
    const nachhaltig = n(e.markt_jahr) != null ? n(e.markt_jahr)
      : ((marktQm != null && wfl > 0) ? r0(marktQm * wfl * 12) : n(e.ansatz_bericht_jahr));
    let ansatz, grund;
    if (e.leer) { ansatz = nachhaltig; grund = 'leer: nachhaltige Miete angesetzt'; leerN++; }
    else if (n(e.vertrag_jahr) == null) { ansatz = n(e.ansatz_bericht_jahr) ?? nachhaltig; grund = 'Vertragsmiete nicht erfasst: Ansatz des Berichts'; vertragFehlt++; }
    else if (nachhaltig != null && n(e.vertrag_jahr) > nachhaltig) { ansatz = nachhaltig; grund = 'über der nachhaltigen Miete: gedeckelt'; overN++; }
    else { ansatz = n(e.vertrag_jahr); grund = (nachhaltig != null && n(e.vertrag_jahr) < nachhaltig) ? 'unter der nachhaltigen Miete: Vertragsmiete zählt' : 'Vertragsmiete'; if (nachhaltig != null && n(e.vertrag_jahr) < nachhaltig) underN++; }
    reWohnen += ansatz || 0;
    return { nr: e.nr, wfl, vertrag_jahr: n(e.vertrag_jahr), nachhaltig_jahr: nachhaltig, ansatz_jahr: ansatz, grund };
  });
  const stp = E.stellplaetze && n(E.stellplaetze.jahr) ? n(E.stellplaetze.jahr) : 0;
  const G = E.gewerbe || null;
  let reGew = 0;
  if (G) {
    const a = n(G.ansatz_jahr) || 0, v = n(G.vertrag_jahr);
    reGew = v != null ? Math.min(a, v) : a;
    if (v == null) hinweise.push('Gewerbe: Vertragsmiete nicht getrennt erfasst - angesetzt ist die Gewerbemiete des Berichts (' + de(a) + ' €/Jahr). Liegt die Vertragsmiete darunter, zählt sie.');
  }
  if (!einh.length && !reGew) return ohneErtragswert(E, out, 'Kein Rohertrag im Bericht');
  if (!(rnd > 0)) return ohneErtragswert(E, out, 'Keine Restnutzungsdauer im Bericht');
  if (leerN) hinweise.push(leerN + ' leere Einheit(en) mit der nachhaltigen Miete angesetzt. Banken prüfen Leerstand besonders (§ 10 Abs. 4) - eine Vermietung vor dem Termin stärkt die Unterlage.');
  if (vertragFehlt) hinweise.push(vertragFehlt + ' Einheit(en) ohne erfasste Vertragsmiete - dort steht der Ansatz des Berichts.');
  if (stp) hinweise.push('Stellplätze wie im Bericht angesetzt (' + de(stp) + ' €/Jahr).');
  const reBel = r0(reWohnen + stp + reGew);
  const reBericht = n(E.bwk && E.bwk.rohertrag);
  const anteilGew = reBel > 0 ? reGew / reBel : 0;

  /* ── § 11 Bewirtschaftungskosten ── */
  const B = E.bwk || {};
  const sw = E.sachwert || null;
  const verwM = n(B.verwaltung), instM = n(B.instandhaltung), mawM = n(B.mietausfall), sumM = n(B.summe);
  const teileBekannt = verwM != null && instM != null && mawM != null;
  const mawQuoteM = (mawM != null && reBericht > 0) ? mawM / reBericht : null;
  const mawMin = BELWERTV.mietausfall_wohnen * (reBel - reGew) + BELWERTV.mietausfall_gewerbe * reGew;
  const maw = Math.max(mawQuoteM != null ? mawQuoteM * reBel : 0, mawMin);
  const verw = Math.max(verwM || 0, BELWERTV.verwaltung_gewerbe * reGew);   // Wohnen: Anlage 1 a) = Anlage 3 ImmoWertV, also der Modellansatz
  /* v6850 · Anlage 1 BelWertV, Instandhaltungskosten: „Kalkulationsbasis: Herstellungskosten … (ohne Baunebenkosten
     und Außenanlagen)“. Die NHK-2010-Kennwerte des Berichts ENTHALTEN die Baunebenkosten (17 / 18 / 19 %), bis v6849
     lag die Mindest-Instandhaltung deshalb um diesen Anteil zu hoch. */
  const bnk = baunebenkostenNhk(E.objektart);
  const hkOhneBnk = sw && n(sw.hk_gebaeude) ? n(sw.hk_gebaeude) / (1 + bnk) : null;
  const instMin = hkOhneBnk ? BELWERTV.instandhaltung_wohnen_hk * hkOhneBnk : 0;
  const inst = Math.max(instM || 0, instMin);
  const sonst = (teileBekannt && sumM != null) ? Math.max(0, sumM - verwM - instM - mawM) : 0;
  /* Nur Summe bekannt (Quote des Ausschusses, z. B. 27 %): die Quote auf den
     Rohertrag der Bank, mindestens das Mietausfallwagnis der Anlage 1. */
  const quoteM = (sumM != null && reBericht > 0) ? sumM / reBericht : null;
  /* v5621 · § 11 Abs. 2 Satz 3: die 15 % gelten fuer Verwaltung, Instandhaltung und Mietausfall
     (Abs. 3 bis 5), sonstige nicht umlegbare Kosten kommen OBENDRAUF. Bis v5620 zaehlten sie mit
     in die Mindestquote - die Huerde fiel zu leicht, der Wert zu hoch. */
  const bwkDrei = teileBekannt ? verw + inst + maw : null;
  let bwkEinzeln = teileBekannt ? bwkDrei + sonst : Math.max(quoteM != null ? quoteM * reBel : (sumM || 0), mawMin);
  const bwkMin15 = BELWERTV.bwk_min_quote * reBel;
  /* Einzelansaetze bekannt: sie sind die kalkulierten Kosten (§ 11 Abs. 2 Satz 4) -
     das Mietausfallwagnis faellt mit dem Rohertrag, die Summe des Modells nicht.
     Unbekannt: die Summe des Modells als Untergrenze. */
  const bwk = r0(teileBekannt ? Math.max(bwkDrei, bwkMin15) + sonst : Math.max(bwkEinzeln, bwkMin15));
  const bwkWeg = bwkMin15 > (teileBekannt ? bwkDrei : bwkEinzeln) ? 'mindestquote_15' : 'einzelansaetze';
  if (bwkWeg === 'mindestquote_15') hinweise.push('Verwaltung, Instandhaltung und Mietausfallwagnis auf die Mindesthöhe von 15 % des Rohertrags angehoben (§ 11 Abs. 2 Satz 3): ' + de(r0(bwkMin15)) + ' € statt ' + de(r0(teileBekannt ? bwkDrei : bwkEinzeln)) + ' €' + (sonst > 0 ? ', dazu sonstige Kosten ' + de(r0(sonst)) + ' €' : '') + '.');
  if (teileBekannt && instMin > (instM || 0)) hinweise.push('Instandhaltung auf den Mindestsatz 0,5 % der Herstellungskosten ohne Baunebenkosten angehoben (Anlage 1 BelWertV): ' + de(r0(instMin)) + ' € statt ' + de(r0(instM || 0)) + ' €.');
  /* § 11 Abs. 1 und 7, Anlage 1: Modernisierungsrisiko objektartenspezifisch. Die Beispiele der Anlage 1 nennen
     reine Wohnhaeuser nicht, Wohn- und Geschaeftshaeuser nur „mit besonderen Ausstattungsmerkmalen“ (0,2 %). */
  if (G && anteilGew > 0) hinweise.push('Ein Modernisierungsrisiko ist nicht angesetzt. Für gewerbliche Teile kann die Bank 0,2 bis 0,75 % der Herstellungskosten abziehen (§ 11 Abs. 7, Anlage 1 BelWertV).');
  if (!teileBekannt) hinweise.push('Der Bericht führt die Bewirtschaftungskosten als Quote (' + (quoteM != null ? pct(quoteM * 100) : 'Summe') + '), nicht einzeln - geprüft wurden die Mindestquote von 15 % und das Mietausfallwagnis.');
  if (n(E.sonstige_ertraege)) hinweise.push('Sonstige Erträge des Berichts sind nicht angesetzt - die Bank rechnet nur mit der nachhaltigen Miete.');

  /* ── § 12 Kapitalisierung, je Nutzung getrennt (Abs. 3 Satz 3) ── */
  const mzW = mindestzins(parameter, 'wohnen');
  const mzG = G ? mindestzins(parameter, 'gewerbe') : null;
  const lzs = n(E.lzs_pct);
  const zW = Math.max(mzW.pct, lzs || 0);
  const zG = mzG ? Math.max(mzG.pct, lzs || 0) : null;
  if (mzW.herkunft === 'untergrenze') hinweise.push(mzW.text);
  const rein = reBel - bwk;
  const teile = [];
  const teil = (name, anteil, zins) => {
    const reinT = rein * anteil, bwT = (bw || 0) * anteil;
    const verz = et ? (n(et.zins_vertrag_jahr) || 0) * anteil : bwT * zins / 100;
    const ndMax = name === 'gewerbe' ? BELWERTV.nd_max_gewerbe : BELWERTV.nd_max_wohnen;
    const nT = Math.min(rnd, ndMax, et && n(et.restlaufzeit) > 0 ? n(et.restlaufzeit) : Infinity);
    const V = vervielfaeltiger(zins, nT);
    /* v5621 · § 13 Abs. 1: traegt das Gebaeude keinen eigenen Ertrag, gilt nur der Bodenwert - nie ein negativer Gebaeudewert */
    const geb = Math.max(0, (reinT - verz) * V);
    teile.push({ nutzung: name, anteil: r2(anteil * 100), zins_pct: zins, rnd_jahre: nT, reinertrag: r0(reinT),
      bodenwertverzinsung: r0(verz), gebaeudereinertrag: r0(reinT - verz), vervielfaeltiger: r2(V), gebaeudeertragswert: r0(geb) });
    return geb;
  };
  let gebEW = teil('wohnen', 1 - anteilGew, zW);
  if (G && anteilGew > 0) gebEW += teil('gewerbe', anteilGew, zG);
  if (teile.some((t) => t.gebaeudereinertrag <= 0)) hinweise.push('Der Reinertrag deckt die Verzinsung des Bodenwerts nicht: das Gebäude trägt beim Mindestzins keinen eigenen Ertrag. Banken prüfen dann besonders, ob das Objekt überhaupt ertragsfähig ist.');
  /* v5621 · § 13 Abs. 2 BelWertV: bei einer Restnutzungsdauer unter 30 Jahren ist ENTWEDER der
     Bodenwertanteil am Reinertrag nur ueber die Restnutzungsdauer zu kapitalisieren ODER es sind die
     abgezinsten Abbruchkosten abzuziehen. Abbruchkosten kennt der Bericht nicht - also der erste Weg:
     die Bodenwertverzinsung ueber die Restnutzungsdauer statt des Bodenwerts auf Dauer. Bis v5620
     fehlte die Regel ganz, der Wert lag zu hoch. Der Wert ohne die Regel steht daneben. */
  const ewOhne13 = r0(gebEW + (et ? 0 : (bw || 0)));
  let ewBel = ewOhne13, p13 = null;
  if (!et && bw && rnd != null && rnd < 30) {
    const bodenRnd = teile.reduce((a, t) => a + t.bodenwertverzinsung * t.vervielfaeltiger, 0);
    ewBel = r0(gebEW + bodenRnd);
    p13 = { angewandt: true, rnd_jahre: rnd, bodenwert: bw, bodenanteil_ueber_rnd: r0(bodenRnd), ertragswert_ohne_regel: ewOhne13,
            text: 'Restnutzungsdauer unter 30 Jahren (§ 13 Abs. 2 BelWertV): der Bodenwertanteil am Reinertrag ist nur über die Restnutzungsdauer kapitalisiert ('
              + de(r0(bodenRnd)) + ' € statt Bodenwert ' + de(bw) + ' €). Die Verordnung erlaubt stattdessen, die abgezinsten Abbruchkosten abzuziehen. Die kennen wir nicht, die Bank wählt den Weg selbst.' };
    hinweise.push(p13.text);
  }
  if (teile.some((t) => t.gebaeudereinertrag <= 0)) hinweise.push('Das Gebäude trägt beim Mindestzins keinen eigenen Ertrag: angesetzt ist nur der Bodenwert (§ 13 Abs. 1). Abbruchkosten sind nicht abgezogen.');
  if (et) { erbbauHinweise(et, hinweise); if (rnd > n(et.restlaufzeit)) hinweise.push('Das Gebäude überlebt den Erbbaurechtsvertrag: kapitalisiert ist nur über die Restlaufzeit von ' + de(n(et.restlaufzeit)) + ' Jahren. Eine Entschädigung bei Ablauf ist nicht angesetzt.'); }
  if (!et && bw && ewBel > 0 && bw > ewBel / 2) hinweise.push('Der Bodenwert macht mehr als die Hälfte des Ertragswerts aus. Die Verordnung verlangt dafür eine besondere Begründung (§ 13 Abs. 3).');
  hinweise.push('Instandhaltungsrückstände, Baumängel und Bauschäden sind nicht abgezogen. Die Bank zieht sie nach der Besichtigung ab (§ 4 Abs. 3 BelWertV).');

  /* ── § 16 Sachwert mit Sicherheitsabschlag ── */
  const swWeg = sachwertBel(sw, bw, { erbbau: et });   /* Kontrolle nach § 4 Abs. 1: ohne Marktabschlag des Abs. 2 Satz 4 */
  const swBel = swWeg ? swWeg.wert : null;
  /* ── § 19 Vergleichswert (nur amtlich) ── */
  /* v5621 · § 4 Abs. 1: Vergleichswert als Kontrolle nur bei Ein-/Zweifamilienhaus und Wohnungseigentum */
  const vglZulaessig = !/mfh|mehrfam|wgh|gewerb|geschaeft|geschäft|buero|büro/i.test(String(E.objektart || ''));
  const vgO = vglZulaessig ? vergleichBel(E.vergleichswert, et) : null;
  const vgBel = vgO ? vgO.wert : null;
  if (swWeg && rnd != null && rnd < 30) hinweise.push('Restnutzungsdauer unter 30 Jahren: im Sachwert zieht die Bank die Abbruchkosten ab (§ 14 Satz 4 BelWertV). Die kennen wir nicht, der Sachwert ist insoweit zu hoch.');

  /* ── § 4 Abs. 1: Ertragswert maßgeblich, Kontrollwert ── */
  const kontroll = swBel != null ? { art: 'sachwert', wert: swBel } : (vgBel != null ? { art: 'vergleichswert', wert: vgBel } : null);
  let abw = null, pruefung = false;
  if (kontroll && ewBel > 0) {
    abw = r2((kontroll.wert - ewBel) / ewBel * 100);
    pruefung = kontroll.wert < ewBel * (1 - BELWERTV.abweichung_pruefung);
    if (pruefung) hinweise.push('Der ' + (kontroll.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert') + ' liegt ' + de(Math.abs(abw), 1) + ' % unter dem Ertragswert. Ab 20 % prüft die Bank, ob Miete und Zins wirklich nachhaltig sind (§ 4 Abs. 1 Satz 3) - und mindert den Ertragswert, wenn sich das nicht begründen lässt.');
  }
  let wert = ewBel, basis = 'ertragswert';
  const vw = n(E.verkehrswert);
  if (vw != null && wert > vw) { wert = vw; basis = 'marktwert_deckel'; hinweise.push('Gedeckelt auf den Verkehrswert des Berichts (' + de(vw) + ' €): der Beleihungswert darf den Marktwert nicht übersteigen (§ 16 Abs. 2 PfandBG).'); }
  const wertGerundet = Math.floor(wert / 1000) * 1000;

  /* ── Beleihungsauslauf ── */
  const { auslauf, klein } = auslaufUndKlein(E.darlehen, wertGerundet, anteilGew);

  Object.assign(out, {
    verfuegbar: true,
    beleihungswert: wertGerundet, basis,
    verkehrswert: vw, verkehrswert_verfahren: E.verkehrswert_verfahren || null,
    verhaeltnis_zum_verkehrswert_pct: vw ? r2(wertGerundet / vw * 100) : null,
    ertragswert: { wert: ewBel, rohertrag: reBel, rohertrag_bericht: reBericht, rohertrag_wohnen: r0(reWohnen), stellplaetze: r0(stp), rohertrag_gewerbe: r0(reGew),
      gewerbeanteil_pct: r2(anteilGew * 100), einheiten: einh, overrent_n: overN, underrent_n: underN, leer_n: leerN,
      bwk: { summe: bwk, quote_pct: reBel > 0 ? r2(bwk / reBel * 100) : null, weg: bwkWeg, verwaltung: r0(verw), instandhaltung: r0(inst), mietausfall: r0(maw), sonstige: r0(sonst),
             modell_summe: sumM, mindestquote_eur: r0(bwkMin15) },
      reinertrag: r0(rein), bodenwert: bw, lzs_bericht_pct: lzs, lzs_stufe: E.lzs_stufe || null,
      zins_wohnen_pct: zW, zins_gewerbe_pct: zG, zins_angehoben: lzs == null || zW > lzs,
      mindestzins_wohnen: mzW, mindestzins_gewerbe: mzG, rnd_jahre: rnd, teile, ertragswert_bericht: n(E.ertragswert_bericht), paragraf_13_2: p13, ertragswert_ohne_13_2: ewOhne13 },
    sachwert: swWeg, vergleichswert: vgO,
    kontrolle: kontroll ? { art: kontroll.art, wert: kontroll.wert, abweichung_pct: abw, besondere_pruefung: pruefung } : null,
    auslauf, kleindarlehen: klein,
  });

  /* ── v6850 · Rechenweg Ertragswert nach BelWertV, Zeile fuer Zeile mit Fundstelle ── */
  const ez = [], ef = [];
  const zz = (pos, w, detail, f, extra) => { ez.push(Object.assign({ pos, wert: w, detail: detail || '' }, extra || {})); ef.push(f || ''); };
  const reDetail = [overN ? overN + ' Einheit(en) auf die nachhaltige Miete gedeckelt' : '', underN ? underN + ' Einheit(en) mit der niedrigeren Vertragsmiete' : '',
    leerN ? leerN + ' leere Einheit(en) mit der nachhaltigen Miete' : '', stp ? 'Stellplätze ' + de(r0(stp)) + ' €' : '', reGew ? 'Gewerbe ' + de(r0(reGew)) + ' €' : '']
    .filter(Boolean).join(', ');
  zz('Rohertrag, nachhaltig', reBel, (reDetail ? reDetail + '. ' : '') + 'Vertragsmiete, höchstens die nachhaltig erzielbare Miete' + (reBericht != null && reBericht !== reBel ? ' (Bericht ' + de(r0(reBericht)) + ' €)' : ''), '§ 10 Abs. 1 BelWertV');
  /* v6850 · ohne Einzelansaetze (Modell des Ausschusses fuehrt eine Quote) nur die Quote nennen, sonst stuenden
     dort „Verwaltung 0 €“ und Teile, die nicht die Summe ergeben (gemessen an Bericht 598, Staging) */
  zz('− Bewirtschaftungskosten', bwk, (teileBekannt
    ? 'Verwaltung ' + de(r0(verw)) + ' €, Instandhaltung ' + de(r0(inst)) + ' €, Mietausfallwagnis ' + de(r0(maw)) + ' €'
      + (sonst > 0 ? ', sonstige nicht umlegbare Kosten ' + de(r0(sonst)) + ' €' : '')
    : 'Quote des Berichts' + (quoteM != null ? ' ' + pct(quoteM * 100) : '') + ' auf den Rohertrag, Einzelansätze weist das Modell nicht aus. Geprüft: Mietausfallwagnis mindestens ' + de(r0(mawMin)) + ' €')
    + '. Zusammen ' + pct(reBel > 0 ? bwk / reBel * 100 : 0)
    + ' des Rohertrags' + (bwkWeg === 'mindestquote_15' ? ', angehoben auf die Mindestquote von 15 %' : ', mindestens 15 % ohne sonstige Kosten'),
    '§ 11 Abs. 2 BelWertV, Anlage 1');
  zz('= Reinertrag', r0(rein), '', '§ 9 Abs. 1 BelWertV', { summe: true });
  const mehr = teile.length > 1;
  teile.forEach((t) => {
    const vor = mehr ? (t.nutzung === 'gewerbe' ? 'Gewerbe ' : 'Wohnen ') + de(t.anteil, 1) + ' %: ' : '';
    if (mehr) zz(vor + 'Anteil am Reinertrag', t.reinertrag, '', '§ 10 Abs. 1 Satz 4, § 12 Abs. 3 Satz 3 BelWertV');
    if (et) zz('− ' + vor + 'Erbbauzins, vertraglich', t.bodenwertverzinsung, 'statt der Verzinsung des Bodenwerts, der Boden gehört dem Grundstückseigentümer', '§ 21 BelWertV, § 9 Abs. 2 BelWertV');
    else zz('− ' + vor + 'Verzinsung des Bodenwerts', t.bodenwertverzinsung, de(r0((bw || 0) * t.anteil / 100)) + ' € × ' + pct(t.zins_pct) + ' (Bodenwert ' + (mehr ? 'anteilig ' : '') + 'mal Kapitalisierungszins)', '§ 9 Abs. 2 BelWertV');
    zz('= ' + vor + 'Reinertrag der baulichen Anlage', t.gebaeudereinertrag, '', '§ 9 Abs. 2 BelWertV', { summe: true });
    zz('× Vervielfältiger', null, 'Kapitalisierungszins ' + pct(t.zins_pct) + ', Restnutzungsdauer ' + de(t.rnd_jahre, Number.isInteger(t.rnd_jahre) ? 0 : 1) + ' Jahre', '§ 12 Abs. 1 BelWertV', { faktor: t.vervielfaeltiger });
    zz('= ' + vor + 'Ertragswert der baulichen Anlage', t.gebaeudeertragswert, t.gebaeudereinertrag <= 0 ? 'kein eigener Ertrag des Gebäudes, nur der Bodenwert zählt' : '', t.gebaeudereinertrag <= 0 ? '§ 13 Abs. 1 BelWertV' : '§ 12 Abs. 1 BelWertV', { summe: true });
  });
  if (p13) zz('+ Bodenwertanteil über die Restnutzungsdauer', p13.bodenanteil_ueber_rnd, 'Restnutzungsdauer unter 30 Jahren: Bodenwertverzinsung nur über die Restnutzungsdauer kapitalisiert statt Bodenwert ' + de(bw) + ' €', '§ 13 Abs. 2 BelWertV');
  else if (et) zz('+ Bodenwert', 0, 'nicht angesetzt, der Boden gehört dem Grundstückseigentümer (Bodenwert ' + de(r0(et.bodenwert)) + ' €)', '§ 21 BelWertV');
  else zz('+ Bodenwert', r0(bw || 0), 'wie im Bericht', '§ 8 Abs. 3, § 15 BelWertV');
  zz('= Ertragswert nach BelWertV', ewBel, '', '§ 8 BelWertV', { summe: true });
  out.rechenweg = {
    ertrag: { zeilen: ez, fundstellen: ef },
    sach: swWeg ? swWeg.rechenweg : null,
    vergleich: vgO ? vgO.rechenweg : null,
    ergebnis: ergebnisWeg(ewBel, 'Ertragswert nach BelWertV (maßgeblich)', '§ 4 Abs. 1 Satz 2 BelWertV', out.kontrolle, vw, wertGerundet),
  };
  /* Kapitalisierungszins in einem Satz, wie ihn der Bericht zeigt (Marcel 08.12.2026) */
  out.zins_text = 'Kapitalisierungszins ' + pct(zW) + (zG != null ? ' Wohnen, ' + pct(zG) + ' Gewerbe' : '') + '. '
    + mzW.text + (mzG ? '. ' + mzG.text : '') + '. '
    + (lzs != null ? (zW > lzs ? 'Der Liegenschaftszins des Berichts (' + pct(lzs) + ') liegt darunter und wird auf den Mindestsatz angehoben.' : 'Der Liegenschaftszins des Berichts (' + pct(lzs) + ') liegt über dem Mindestsatz und bleibt.') : '')
    + ' Für Wohnen, Büro und Handel sieht Anlage 3 keinen Aufschlag vor. Nur bei erstklassigen Objekten darf die Bank den Mindestsatz um höchstens 0,5 Prozentpunkte unterschreiten, mit Begründung im Gutachten (§ 12 Abs. 5). Hier nicht angewandt.';
  out.sicherheitsabschlag_text = swWeg
    ? 'Sicherheitsabschlag ' + de(BELWERTV.sicherheitsabschlag_hk * 100) + ' % auf den Herstellungswert: ' + de(swWeg.sicherheitsabschlag) + ' € (§ 16 Abs. 2 BelWertV).'
    : (vgO ? 'Sicherheitsabschlag ' + de(BELWERTV.sicherheitsabschlag_vergleich * 100) + ' % auf den Vergleichswert (§ 19 Abs. 1 BelWertV).' : null);
  if (lzs != null && zW > lzs) hinweise.unshift('Kapitalisierungszins ' + pct(zW) + ' statt des Liegenschaftszinses ' + pct(lzs) + ' aus dem Bericht: Banken dürfen den Mindestzins des § 12 Abs. 4 nicht unterschreiten. Das ist der größte Unterschied zum Verkehrswert.');
  if (overN) hinweise.unshift(overN + ' Einheit(en) über der nachhaltigen Miete: auf die nachhaltige Miete gedeckelt (§ 10 Abs. 1).');
  return out;
}
