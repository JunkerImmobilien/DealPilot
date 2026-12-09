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

export const VERSION = 'v7100';   // v6950: Erbbaurecht-Deckel (erbbauAusBericht) · v7070: Erbbaurecht im Sach-/Vergleichs-/Ertragswert (§ 21), Marktabschlag § 4 Abs. 2 Satz 4 · v7100: Erbbaurecht nach dem Muenchner Verfahren (Abschlaege 1 bis 3, Erbbauzins bleibt/Vorlast), Aussenanlagen x 0,9, Baunebenkosten hoechstens 20 %, RND Anlage 2, § 13 Abs. 1 abgezinst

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
  /* v7100 · Auslegung der Aufsicht zu § 21 BelWertV (Rundschreiben 13/2009 der BaFin, Wortlaut gelesen 08.12.2026,
     Dateien/Konzepte/BelWertV-Recherche-2026-12-08.md Abschnitt 6.7): Abschlag 3 „allgemeine Nachteile“ mindestens
     10 % bis 50 % des Bodenwerts bzw. 5 % bis 15 % des Beleihungswerts des Volleigentums. Angesetzt ist die
     unterste Kante. Der Erbbauzins wird mit hoechstens 5 % kapitalisiert. */
  erbbau_abschlag3_bodenwert_min: 0.10,
  erbbauzins_kapzins_max_pct: 5,
  instandhaltung_einfach_hk: 0.008,  // Anlage 1, Instandhaltung a) 0,8 % (Hallen, einfaches Gewerbe)
});

/* v7100 · Anlage 2 BelWertV: Maximalsaetze der Nutzungsdauer je Nutzungsart (§ 12 Abs. 2). Bis v7099 galt fuer jeden
   gewerblichen Teil pauschal 60 Jahre (Geschaefts- und Buerohaeuser). Wohnhaeuser 80. */
export function ndMaxBelWertV(objektart, nutzung) {
  if (nutzung !== 'gewerbe') return BELWERTV.nd_max_wohnen;
  const a = String(objektart || '').toLowerCase();
  if (/fachmarkt|verbrauchermarkt|discount|tankstell|freizeit|sporthalle|kino/.test(a)) return 30;
  if (/warenhaus|kaufhaus|hotel|pflege|logistik|lager|produktion|halle|parkhaus/.test(a)) return 40;
  return BELWERTV.nd_max_gewerbe;   // Geschaefts- und Buerohaeuser, Wohn- und Geschaeftshaeuser
}

/* Baunebenkosten, die in den NHK-2010-Kennwerten ENTHALTEN sind (Anlage 4 ImmoWertV, Fussnoten; siehe
   lib/nhk2010.js): Anlage 1 BelWertV rechnet die Instandhaltung auf die Herstellungskosten OHNE sie. */
/* v7100 · dazu Banken und Geschaeftshaeuser 22 %, Buerogebaeude 18 % (Anlage 4 ImmoWertV, lib/nhk2010.js). Bis v7099 fiel
   jedes Gewerbe auf 17 %. Reihenfolge: das Wohn- und Geschaeftshaus zuerst, sein Name enthaelt „Geschaeftshaus“. */
export function baunebenkostenNhk(objektart) {
  const a = String(objektart || '').toLowerCase();
  if (/wgh|wohn-? ?und gesch|misch/.test(a)) return 0.18;
  if (/mfh|mehrfam/.test(a)) return 0.19;
  if (/bank|gesch(ä|ae)ftsh|warenhaus|kaufhaus/.test(a)) return 0.22;
  if (/b(ü|ue)ro|verwaltungsgeb/.test(a)) return 0.18;
  return 0.17;
}
/* v7100 · § 16 Abs. 3 BelWertV: Baunebenkosten hoechstens 20 % des nach Abs. 2 verminderten Herstellungswerts. Die
   NHK-Kennwerte enthalten sie schon. Bis 20 % ist 10 % auf den Kennwert dasselbe wie 10 % auf die Kosten ohne sie plus
   Baunebenkosten auf den gekuerzten Wert, nur darueber (22 %) wird gekappt: x 1,20 / 1,22. */
export function baunebenkostenFaktor(objektart) {
  const b = baunebenkostenNhk(objektart);
  return b > BELWERTV.baunebenkosten_max ? (1 + BELWERTV.baunebenkosten_max) / (1 + b) : 1;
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
    /* v7100 · bleibt der Erbbauzins nach einer Versteigerung bestehen? 'ja' | 'nein' | sonst unbekannt (Feld am Objekt) */
    erbbauzins_bestehen_bleibt: ['ja', 'nein'].includes(String(X.erbbauzins_bestehen_bleibt || '').toLowerCase()) ? String(X.erbbauzins_bestehen_bleibt).toLowerCase() : 'unbekannt',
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
/* v7100 · ERBBAURECHT NACH DER AUSLEGUNG DER AUFSICHT ZU § 21 BelWertV (Rundschreiben 13/2009 der BaFin, „Münchner
   Verfahren“, Wortlaut gelesen 08.12.2026, Recherche Abschnitt 6.7). Bis v7099 stand im Sach- und Vergleichswert statt
   des Bodens der Bodenwertanteil des § 50 ImmoWertV (angemessener Erbbauzins 3 % gegen Abzinsung 1,8 %): 71.327 € und
   damit MEHR als der ganze Zeitwert der Bodennutzung (68.130 €), dazu fehlte der Abschlag fuer die allgemeinen Nachteile.
   Jetzt fuer alle drei Wege gleich:
     Ausgang ist der Beleihungswert des VOLLEIGENTUMS (mit Bodenwert, mit Marktabschlag § 4 Abs. 2 Satz 4),
     − Abschlag 1: Bodenwert, abgezinst ueber die Restlaufzeit (Sach-/Vergleichsweg Liegenschaftszins, Ertragsweg
       Kapitalisierungszins), vom Boden bleibt nur der Zeitwert der Nutzung,
     − Abschlag 2: Gebaeude bei Ablauf, wenn es den Vertrag ueberlebt, abgezinst, ohne Entschaedigung,
     − Abschlag 3: allgemeine Nachteile, Mindestansatz 10 % des Bodenwerts (untere Kante der Auslegung),
     = Erbbaurecht OHNE Erbbauzins. Der Erbbauzins (hoechstens 5 % kapitalisiert) geht danach in schluss() ab, wenn er
       nach einer Versteigerung bestehen bleibt, sonst ist er Vorlast gegen die 60-%-Grenze.
   Der Bodenwertanteil des § 50 bleibt richtig fuer den VERKEHRSWERT des Erbbaurechts im Bericht und bleibt dessen Deckel. */
const vAb = (iPct, jahre) => Math.pow(1 + iPct / 100, -jahre);
function erbbauAbschlaege(voll, et, bw, zins, gebAblauf) {
  const rlz = n(et.restlaufzeit), iPct = zins.pct;
  const v = vAb(iPct, rlz);
  const a1 = (bw || 0) * v, a2 = Math.max(0, gebAblauf || 0), a3 = BELWERTV.erbbau_abschlag3_bodenwert_min * (bw || 0);
  const wert = r0(Math.max(0, voll - a1 - a2 - a3));
  const zeilen = [], fund = [];
  zeilen.push({ pos: '− Abschlag 1: Boden fällt bei Ablauf zurück', wert: r0(a1), detail: 'Bodenwert ' + de(r0(bw || 0)) + ' € abgezinst über die Restlaufzeit von '
    + de(rlz) + ' Jahren mit ' + zins.name + ' ' + pct(iPct, 2) + ' (Faktor ' + de(v, 4) + '). Vom Boden bleibt nur der Wert der Nutzung bis zum Ablauf, ' + de(r0((bw || 0) - a1)) + ' €' });
  fund.push('§ 21 Satz 1 BelWertV');
  zeilen.push({ pos: '− Abschlag 2: Gebäude bei Ablauf', wert: r0(a2), detail: a2 > 0
    ? 'das Gebäude überlebt das Erbbaurecht. Sein Restwert bei Ablauf ist abgezinst abgezogen, eine Entschädigung ist nicht angerechnet'
    : 'die Restnutzungsdauer endet vor dem Erbbaurecht, kein Abschlag' });
  fund.push('§ 21 Satz 3 BelWertV');
  zeilen.push({ pos: '− Abschlag 3: allgemeine Nachteile des Erbbaurechts', wert: r0(a3), detail: 'Mindestansatz ' + de(BELWERTV.erbbau_abschlag3_bodenwert_min * 100)
    + ' % des Bodenwerts. Die Bank setzt oft mehr an, üblich bis 50 % des Bodenwerts oder 5 bis 15 % des Werts bei Volleigentum' });
  fund.push('§ 21 Satz 2 BelWertV');
  return { abschlag1: r0(a1), abschlag2: r0(a2), abschlag3: r0(a3), abzinsfaktor: Math.round(v * 10000) / 10000, zins_pct: iPct, bodenwert: r0(bw || 0),
    wert_volleigentum: r0(voll), wert, zeilen, fund };
}
/* Zins fuer die Abzinsung im Sach- und Vergleichsweg: „grundsaetzlich der Liegenschaftszinssatz“. Zuerst der Satz, mit dem
   der Bericht das Erbbaurecht rechnet, dann der des Ertragswerts, sonst der Mindestzins (dann so benannt). */
function erbbauZinsSach(E, et, parameter) {
  const l = n(et && et.kapitalzins_pct) ?? n(E.lzs_pct);
  if (l != null && l > 0) return { pct: l, name: 'dem Liegenschaftszins' };
  return { pct: mindestzins(parameter, 'wohnen').pct, name: 'dem Kapitalisierungszins' };
}
/* Erbbauzins nach der Auslegung zu § 21: kapitalisiert mit hoechstens 5 % ueber die Restlaufzeit. Ob er nach einer
   Versteigerung bestehen bleibt (§ 9 Abs. 3 ErbbauRG), steht im Vertrag: Feld erbbauzins_bestehen_bleibt am Objekt. */
function erbbauzinsAus(E) {
  const et = E && E.erbbaurecht && E.erbbaurecht.teile;
  if (!et) return null;
  const z = n(et.zins_vertrag_jahr), rlz = n(et.restlaufzeit);
  if (!(z > 0) || !(rlz > 0)) return null;
  const i = BELWERTV.erbbauzins_kapzins_max_pct, a = vervielfaeltiger(i, rlz);
  const m = String(E.erbbauzins_bestehen_bleibt || '').toLowerCase();
  return { jahr: z, restlaufzeit: rlz, zins_pct: i, barwertfaktor: Math.round(a * 10000) / 10000, kapitalisiert: r0(z * a),
    modus: (m === 'ja' || m === 'nein') ? m : 'unbekannt' };
}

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

/** § 16 Abs. 2: Sachwert mit Sicherheitsabschlag auf die Herstellungskosten.
 *  opt: { erbbau, marktabschlag, objektart, rnd, erbbau_zins: { pct, name } } */
export function sachwertBel(sw, bwFallback, opt) {
  if (!sw || !(n(sw.hk_gebaeude) > 0)) return null;
  const O = opt || {};
  const et = O.erbbau || null;   /* v7070 · Teile des Erbbaurechts (erbbauAusBericht().teile) */
  const hkv = n(sw.hk_gebaeude), awm = n(sw.alterswertminderung) || 0;
  const altersfaktor = (hkv + awm) / hkv;
  const hkAbschlag = hkv * (1 - BELWERTV.sicherheitsabschlag_hk);
  /* v7100 · § 16 Abs. 3: Baunebenkosten hoechstens 20 % des verminderten Herstellungswerts (nur Geschaeftshaus, 22 %) */
  const bnkF = baunebenkostenFaktor(O.objektart);
  const hkBel = hkAbschlag * bnkF;
  const gebBel = hkBel * altersfaktor;
  const rest = Math.max(0, (n(sw.gebaeude_sachwert) || 0) - (hkv + awm) - (n(sw.aussenanlagen) || 0)); // z. B. Garage
  /* v6850 · § 16 Abs. 1 Satz 4: Aussenanlagen hoechstens 5 % „des Herstellungswerts“ - das ist der Wert nach
     Abs. 1, VOR dem Sicherheitsabschlag des Abs. 2. Der Bericht fuehrt die Aussenanlagen gealtert (Prozent vom
     Gebaeudesachwert), also wird gegen den gealterten Herstellungswert verglichen. Bis v6849 stand hier der
     schon um 10 % gekuerzte Wert, die Grenze lag 10 % zu niedrig. */
  /* v7100 · Recherche 6.2: danach trifft der Sicherheitsabschlag auch die Aussenanlagen (§ 14 Satz 3 zaehlt sie zur
     baulichen Anlage, der Zweck des Abs. 2 trifft sie genauso). Reihenfolge: Deckel am ungekuerzten Wert, dann der
     Abschlag. Bis v7099 gingen sie ungekuerzt ein, die Garage dagegen gekuerzt. */
  const aussenBericht = n(sw.aussenanlagen) || 0;
  const aussenGrenze = BELWERTV.aussenanlagen_max * hkv * altersfaktor;
  const aussenGedeckelt = Math.min(aussenBericht, aussenGrenze);
  const aussen = aussenGedeckelt * (1 - BELWERTV.sicherheitsabschlag_hk);
  const bwS = n(sw.bodenwert) ?? n(bwFallback) ?? (et ? n(et.bodenwert) : null) ?? 0;
  const restBel = rest * (1 - BELWERTV.sicherheitsabschlag_hk);
  const wertVor = r0(gebBel + restBel + aussen + bwS);
  /* v7070 · § 4 Abs. 2 Satz 4 BelWertV: „Bei der Ableitung des Beleihungswerts aus dem Sachwert ist regelmäßig zu prüfen,
     ob aufgrund der Merkmale des Objekts und der regionalen Marktgegebenheiten unter besonderer Berücksichtigung der
     Nachhaltigkeit ein Abschlag vom Sachwert erforderlich ist.“ Die BelWertV kennt keinen Sachwertfaktor, ihr Sicherheits-
     abschlag (§ 16 Abs. 2) trifft nur den Herstellungswert. Zahlt der Markt laut Gutachterausschuss weniger als den
     Sachwert (Sachwertfaktor unter 1), ist der Abschlag erforderlich, angesetzt in Hoehe des Faktors. Nur wenn der
     Beleihungswert aus dem Sachwert abgeleitet wird (O.marktabschlag), nie als Zuschlag. Gemessen an Habighorst 17,
     Bericht 705: ohne ihn 424.090 € Sachwert nach BelWertV gegen 415.011 € Verkehrswert. */
  const swf = n(sw.sachwertfaktor);
  const markt = O.marktabschlag === true && swf != null && swf > 0 && swf < 1;
  const wertVoll = markt ? r0(wertVor * swf) : wertVor;
  /* v7100 · Erbbaurecht: Abschlaege 1 bis 3 vom Volleigentum. Gebaeude bei Ablauf: Wert der baulichen Anlage nach
     BelWertV, linear auf die Jahre nach Ablauf, abgezinst. */
  let eb = null;
  if (et && n(et.restlaufzeit) > 0) {
    const rlz = n(et.restlaufzeit), rnd = n(O.rnd);
    const zins = O.erbbau_zins || { pct: n(et.kapitalzins_pct) || BELWERTV.korridor_wohnen[1], name: 'dem Liegenschaftszins' };
    const gebAbl = (rnd != null && rnd > rlz) ? (gebBel + restBel + aussen) * (rnd - rlz) / rnd * vAb(zins.pct, rlz) : 0;
    eb = erbbauAbschlaege(wertVoll, et, bwS, zins, gebAbl);
  }
  const wert = eb ? eb.wert : wertVoll;
  /* Rechenweg mit Fundstelle (Zeilenformat wie die Staffeln des Berichts: pos, detail, wert | faktor, summe) */
  const zeilen = [], fund = [];
  const z = (pos, wertZ, detail, f, extra) => { zeilen.push(Object.assign({ pos, wert: wertZ, detail: detail || '' }, extra || {})); fund.push(f || ''); };
  z('Herstellungswert des Gebäudes, neu', r0(hkv), 'Herstellungskosten aus dem Sachwert des Berichts (NHK 2010 je m² Bruttogrundfläche × Fläche × Baupreisindex), vor Alterswertminderung. Ausgangswert der Bank, nicht der Wert des Hauses', '§ 16 Abs. 1 BelWertV');
  z('− Sicherheitsabschlag ' + de(BELWERTV.sicherheitsabschlag_hk * 100) + ' %', r0(hkv - hkAbschlag), 'Mindestabschlag wegen möglicher Baupreissenkungen', '§ 16 Abs. 2 BelWertV');
  if (bnkF < 1) z('− Baunebenkosten über 20 %', r0(hkAbschlag - hkBel), 'die Kennwerte enthalten ' + pct(baunebenkostenNhk(O.objektart) * 100, 0) + ' Baunebenkosten, die Verordnung lässt höchstens 20 % des verminderten Herstellungswerts zu', '§ 16 Abs. 3 BelWertV');
  z('= verminderter Herstellungswert', r0(hkBel), '', bnkF < 1 ? '§ 16 Abs. 2 und 3 BelWertV' : '§ 16 Abs. 2 BelWertV', { summe: true });
  z('× Alterswertminderungsfaktor', null, 'Restnutzungsdauer zu Gesamtnutzungsdauer, wie im Bericht', '§ 17 Abs. 1 BelWertV', { faktor: Math.round(altersfaktor * 1000) / 1000 });
  z('= Wert der baulichen Anlage', r0(gebBel), '', '§ 14 Satz 2 BelWertV', { summe: true });
  if (rest > 0) z('+ Garage und sonstige Anlagen', r0(restBel), 'aus dem Bericht, ebenfalls um ' + de(BELWERTV.sicherheitsabschlag_hk * 100) + ' % gekürzt', '§ 16 Abs. 2 BelWertV');
  if (aussenBericht > 0) z('+ Außenanlagen', r0(aussen), (aussenGedeckelt < aussenBericht
    ? 'auf höchstens ' + de(BELWERTV.aussenanlagen_max * 100) + ' % des Herstellungswerts begrenzt (Bericht ' + de(r0(aussenBericht)) + ' €, Grenze ' + de(r0(aussenGrenze)) + ' €)'
    : 'wie im Bericht (' + de(r0(aussenBericht)) + ' €), unter der Grenze von ' + de(BELWERTV.aussenanlagen_max * 100) + ' % des Herstellungswerts')
    + ', danach wie das Gebäude um ' + de(BELWERTV.sicherheitsabschlag_hk * 100) + ' % gekürzt', '§ 16 Abs. 1 Satz 4, Abs. 2, § 14 Satz 3 BelWertV');
  z('+ Bodenwert', r0(bwS), et ? 'wie bei Volleigentum. Was das Erbbaurecht davon nimmt, steht unten' : 'wie im Bericht', '§ 14 Satz 1, § 15 BelWertV');
  if (markt) {
    z('= Sachwert vor Marktabschlag', wertVor, '', '§ 14 BelWertV', { summe: true });
    z('− Abschlag für die regionale Marktlage', wertVor - wertVoll, 'der Gutachterausschuss belegt mit dem Sachwertfaktor ' + de(swf, 3) + ', dass der Markt hier weniger als den Sachwert zahlt. Abschlag ' + pct((1 - swf) * 100) + ' in derselben Höhe', '§ 4 Abs. 2 Satz 4 BelWertV');
  }
  if (eb) {
    z('= Sachwert bei Volleigentum nach BelWertV', wertVoll, '', markt ? '§ 4 Abs. 2, § 14 BelWertV' : '§ 14 BelWertV', { summe: true });
    eb.zeilen.forEach((zl, i) => { zeilen.push(zl); fund.push(eb.fund[i]); });
    z('= Sachwert des Erbbaurechts nach BelWertV', wert, 'ohne den Erbbauzins, er folgt im Ergebnis', '§ 21 BelWertV', { summe: true });
  } else z('= Sachwert nach BelWertV', wert, '', markt ? '§ 4 Abs. 2, § 14 BelWertV' : '§ 14 BelWertV', { summe: true });
  return { wert_vor_marktabschlag: wertVor, marktabschlag: markt ? wertVor - wertVoll : 0, marktabschlag_faktor: markt ? swf : null, wert_volleigentum: wertVoll,
    sachwertfaktor_bericht: swf, erbbau: eb ? { abschlag1: eb.abschlag1, abschlag2: eb.abschlag2, abschlag3: eb.abschlag3, abzinsfaktor: eb.abzinsfaktor, zins_pct: eb.zins_pct, bodenwert: eb.bodenwert, wert_volleigentum: eb.wert_volleigentum } : null,
    herstellungskosten: r0(hkv), sicherheitsabschlag: r0(hkv - hkAbschlag), sicherheitsabschlag_pct: BELWERTV.sicherheitsabschlag_hk * 100, baunebenkosten_kappung: r0(hkAbschlag - hkBel), herstellungswert_vermindert: r0(hkBel),
    altersfaktor: Math.round(altersfaktor * 1000) / 1000, gebaeude: r0(gebBel), sonstige_anlagen: r0(restBel),
    aussenanlagen: r0(aussen), aussenanlagen_gedeckelt: r0(aussenGedeckelt), aussenanlagen_bericht: r0(aussenBericht), aussenanlagen_grenze: r0(aussenGrenze), bodenwert: r0(bwS), wert, sachwert_bericht: n(sw.wert_bericht),
    rechenweg: { zeilen, fundstellen: fund } };
}

/* § 19 Abs. 1 Satz 2: Vergleichswert mit Sicherheitsabschlag, als Rechenweg.
   v7100 · Erbbaurecht: die Vergleichspreise sind Volleigentum. Erst der Sicherheitsabschlag, dann die Abschlaege 1 bis 3
   (Auslegung zu § 21). Gebaeude bei Ablauf: Vergleichswert ohne Boden, linear auf die Jahre nach Ablauf, abgezinst. */
function vergleichBel(vgl, et, opt) {
  const a0 = vgl && n(vgl.wert);
  if (a0 == null) return null;
  const O = opt || {};
  const voll = r0(a0 * (1 - BELWERTV.sicherheitsabschlag_vergleich));
  const zeilen = [{ pos: 'Vergleichswert des Berichts (amtliche Grundlage)', wert: r0(a0), detail: (vgl.art === 'immobilienrichtwert' ? 'aus dem Immobilienrichtwert des Gutachterausschusses' : 'aus dem Vergleichsfaktor des Gutachterausschusses') + (et ? ', bei Volleigentum' : '') }];
  const fund = ['§ 19 Abs. 1 Satz 1 BelWertV'];
  zeilen.push({ pos: '− Sicherheitsabschlag ' + de(BELWERTV.sicherheitsabschlag_vergleich * 100) + ' %', wert: r0(a0 - voll), detail: 'Mindestabschlag' }); fund.push('§ 19 Abs. 1 Satz 2 BelWertV');
  let eb = null;
  if (et && n(et.restlaufzeit) > 0) {
    const rlz = n(et.restlaufzeit), rnd = n(O.rnd), bw = n(et.bodenwert) || 0;
    const zins = O.erbbau_zins || { pct: n(et.kapitalzins_pct) || BELWERTV.korridor_wohnen[1], name: 'dem Liegenschaftszins' };
    const gebAbl = (rnd != null && rnd > rlz) ? Math.max(0, voll - bw) * (rnd - rlz) / rnd * vAb(zins.pct, rlz) : 0;
    eb = erbbauAbschlaege(voll, et, bw, zins, gebAbl);
    zeilen.push({ pos: '= Vergleichswert bei Volleigentum nach BelWertV', wert: voll, detail: '', summe: true }); fund.push('§ 19 Abs. 1 BelWertV');
    eb.zeilen.forEach((zl, i) => { zeilen.push(zl); fund.push(eb.fund[i]); });
    zeilen.push({ pos: '= Vergleichswert des Erbbaurechts nach BelWertV', wert: eb.wert, detail: 'ohne den Erbbauzins, er folgt im Ergebnis', summe: true }); fund.push('§ 21 BelWertV');
  } else { zeilen.push({ pos: '= Vergleichswert nach BelWertV', wert: voll, detail: '', summe: true }); fund.push('§ 19 Abs. 1 BelWertV'); }
  const wert = eb ? eb.wert : voll;
  return { wert, ausgang: a0, wert_volleigentum: voll, erbbau_abschlag: eb ? voll - eb.wert : null,
    erbbau: eb ? { abschlag1: eb.abschlag1, abschlag2: eb.abschlag2, abschlag3: eb.abschlag3, abzinsfaktor: eb.abzinsfaktor, zins_pct: eb.zins_pct, bodenwert: eb.bodenwert } : null,
    sicherheitsabschlag_pct: BELWERTV.sicherheitsabschlag_vergleich * 100,
    rechenweg: { zeilen, fundstellen: fund } };
}

/* Ergebnis als Rechenweg: maßgeblicher Wert, Kontrolle, Erbbauzins, Deckel, Rundung */
function ergebnisWeg(start, startPos, startFund, kontroll, vw, wertG, ez) {
  const zeilen = [], fund = [];
  /* der Kontrollwert steht als Erlaeuterung am maßgeblichen Wert, nicht als Rechenzeile (er wird nicht addiert) */
  const kText = kontroll ? 'Kontrolle ' + (kontroll.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert') + ' nach BelWertV ' + de(r0(kontroll.wert)) + ' €'
    + (kontroll.abweichung_pct != null ? (kontroll.abweichung_pct >= 0 ? ', ' + de(kontroll.abweichung_pct, 1) + ' % darüber' : ', ' + de(-kontroll.abweichung_pct, 1) + ' % darunter') : '')
    + (kontroll.besondere_pruefung ? '. Mehr als 20 % darunter: die Bank prüft Miete und Zins besonders (§ 4 Abs. 1 Satz 3)' : '') : '';
  zeilen.push({ pos: startPos, wert: r0(start), detail: kText }); fund.push(startFund);
  let lauf = start;
  /* v7100 · Erbbauzins, der nach einer Versteigerung bestehen bleibt: kapitalisiert vom Wert (Auslegung zu § 21) */
  if (ez) {
    zeilen.push({ pos: '− Erbbauzins, kapitalisiert', wert: ez.kapitalisiert, detail: de(r0(ez.jahr)) + ' € im Jahr × Barwertfaktor ' + de(ez.barwertfaktor, 2)
      + ' (' + pct(ez.zins_pct, 0) + ', ' + de(ez.restlaufzeit) + ' Jahre Restlaufzeit). '
      + (ez.modus === 'ja' ? 'Er bleibt nach einer Versteigerung bestehen und mindert deshalb den Wert'
        : 'Angesetzt ist der vorsichtigere Fall, dass er nach einer Versteigerung bestehen bleibt. Ob das so ist, steht im Erbbaurechtsvertrag') });
    fund.push('§ 21 BelWertV, § 9 Abs. 3 ErbbauRG');
    lauf = start - ez.kapitalisiert;
    zeilen.push({ pos: '= Wert des Erbbaurechts mit Erbbauzins', wert: r0(lauf), detail: '', summe: true }); fund.push('§ 21 BelWertV');
  }
  if (vw != null && lauf > vw) {
    zeilen.push({ pos: '− Begrenzung auf den Verkehrswert des Berichts', wert: r0(lauf - vw), detail: 'der Beleihungswert darf den Marktwert nicht übersteigen' });
    fund.push('§ 16 Abs. 2 Satz 3 PfandBG'); lauf = vw;
  }
  if (lauf - wertG >= 1) { zeilen.push({ pos: '− Abrundung auf volle 1.000 €', wert: r0(lauf - wertG), detail: '' }); fund.push(''); }
  zeilen.push({ pos: '= Beleihungswert, indikativ', wert: wertG, detail: 'keine Beleihungswertermittlung durch die Bank', summe: true });
  fund.push('§ 3, § 4 BelWertV');
  return { zeilen, fundstellen: fund };
}

/* v7100 · EINE Stelle fuer den Schluss aller drei Wege: Erbbauzins (bleibt bestehen / Vorlast / unbekannt), Deckel,
   Abrundung. Liefert den Beleihungswert und die Vorlast fuer die 60-%-Grenze. Bei „unbekannt“ beide Werte, angesetzt
   der vorsichtigere (Recherche 6.7 Nr. 5). */
function schluss(out, E, start, startPos, startFund, kon, vw) {
  const ez = erbbauzinsAus(E);
  const fl = (w) => Math.floor(Math.max(0, w) / 1000) * 1000;
  const deckel = (w) => (vw != null && w > vw ? vw : w);
  const abzug = !!ez && ez.modus !== 'nein';
  const bwG = fl(deckel(abzug ? start - ez.kapitalisiert : start));
  out.rechenweg = out.rechenweg || {};
  out.rechenweg.ergebnis = ergebnisWeg(start, startPos, startFund, kon, vw, bwG, abzug ? ez : null);
  if (!ez) return { bwG, vorlast: 0 };
  const mit = fl(deckel(start - ez.kapitalisiert)), ohne = fl(deckel(start));
  const grenze = r0(ohne * BELWERTV.beleihungsgrenze), deck = r0(grenze - ez.kapitalisiert);
  out.erbbauzins = Object.assign({}, ez, { wert_bleibt_bestehen: mit, wert_vorlast: ohne, grenze_60_vorlast: grenze, deckungsfaehig_vorlast: deck,
    spanne: ez.modus === 'unbekannt' ? [mit, ohne] : null });
  const kap = 'mit ' + pct(ez.zins_pct, 0) + ' über die Restlaufzeit kapitalisiert ' + de(ez.kapitalisiert) + ' €';
  if (ez.modus === 'ja') out.hinweise.push('Der Erbbauzins (' + de(r0(ez.jahr)) + ' € im Jahr) bleibt laut Angabe auch nach einer Versteigerung bestehen. Er ist deshalb '
    + kap + ' vom Wert abgezogen (Auslegung der Aufsicht zu § 21 BelWertV).');
  else if (ez.modus === 'nein') out.hinweise.push('Der Erbbauzins (' + de(r0(ez.jahr)) + ' € im Jahr) bleibt laut Angabe nach einer Versteigerung nicht bestehen. Geht er der Grundschuld im Rang vor, zählt er bei der Bank als Vorlast: '
    + 'Von 60 % des Beleihungswerts (' + de(grenze) + ' €) geht der Erbbauzins, ' + kap + ', ab. Für das Darlehen bleiben ' + de(deck) + ' € im pfandbrieffähigen Teil (Auslegung der Aufsicht zu § 21 BelWertV, § 14 PfandBG).');
  else out.hinweise.push('Ob der Erbbauzins (' + de(r0(ez.jahr)) + ' € im Jahr) nach einer Versteigerung bestehen bleibt, steht im Erbbaurechtsvertrag (Vereinbarung nach § 9 Abs. 3 ErbbauRG). '
    + 'Bleibt er bestehen, zieht die Bank ihn ' + kap + ' vom Wert ab: Beleihungswert ' + de(mit) + ' €. '
    + 'Sonst zählt er als Vorlast: Beleihungswert ' + de(ohne) + ' €, davon 60 % sind ' + de(grenze) + ' €, abzüglich des Erbbauzinses bleiben ' + de(deck) + ' € im pfandbrieffähigen Teil. '
    + 'Angesetzt ist der vorsichtigere Wert. Trag die Angabe im Reiter Objekt beim Erbbaurecht ein, dann rechnet DealPilot nur den passenden Fall.');
  return { bwG, vorlast: ez.modus === 'nein' ? ez.kapitalisiert : 0 };
}

/* § 4 Abs. 2: bei EZFH und Wohnungseigentum darf sich der Beleihungswert am
   Sach- oder Vergleichswert orientieren - nur bei zweifelsfreier Eignung zur
   Eigennutzung. Ohne Ertragswert zeigen wir genau das, gekennzeichnet.
   v7100 · Recherche 6.4: beim Haus der Sachwert zuerst (wie eigennutzungWeg, ob ein Immobilienrichtwert die „fünf
   Vergleichspreise“ des § 4 Abs. 2 Satz 3 ersetzt, ist offen). Ohne Angabe der Eigennutzung kann das Objekt vermietet
   sein: dann muss die Bank die Wertminderung aus der Vermietung abziehen (Satz 2). Eine Hoehe nennt die Verordnung
   nicht, belegt ist keine. Deshalb kein Abzug, aber ausdruecklich „vorlaeufig, ohne Abzug fuer die Vermietung“. */
function ohneErtragswert(E, out, grund, parameter) {
  const art = String(E.objektart || '').toLowerCase();
  const ezfhEtw = /efh|zfh|einfamil|zweifamil|dhh|doppel|reihen|\brh\b|etw|wohnung/.test(art);
  const et = (E.erbbaurecht && E.erbbaurecht.teile) || null;   /* v7070 · § 21 */
  const ezS = et ? erbbauZinsSach(E, et, parameter) : null;
  const sw = sachwertBel(E.sachwert, E.bodenwert, { erbbau: et, marktabschlag: true, objektart: E.objektart, rnd: E.rnd_jahre, erbbau_zins: ezS });
  const vgO = vergleichBel(E.vergleichswert, et, { rnd: E.rnd_jahre, erbbau_zins: ezS });
  const vg = vgO ? vgO.wert : null;
  const kSw = sw ? { art: 'sachwert', wert: sw.wert } : null, kVg = vg != null ? { art: 'vergleichswert', wert: vg } : null;
  const k = eigennutzungsBasis(E.objektart) === 'haus' ? (kSw || kVg) : (kVg || kSw);
  if (!ezfhEtw || !k) { out.grund = grund + ' - ohne Ertragswert des Marktberichts (Stufe 3) ist kein Check möglich.'; return out; }
  const vw = n(E.verkehrswert);
  const vermietet = E.eigennutzung !== true;
  out.hinweise.push('Kein Ertragswert: bei Ein-/Zweifamilienhäusern und Eigentumswohnungen darf sich die Bank am '
    + (k.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert') + ' orientieren - aber nur, wenn das Objekt zweifelsfrei zur Eigennutzung taugt und dauerhaft nachgefragt wird (§ 4 Abs. 2 BelWertV).');
  if (vermietet) out.hinweise.push('Vorläufig, ohne Abzug für die Vermietung: Ist das Objekt vermietet, muss die Bank die Wertminderung durch die Vermietung nachvollziehbar ermitteln und vom Beleihungswert abziehen (§ 4 Abs. 2 Satz 2 BelWertV). '
    + 'Eine übliche Höhe nennt die Verordnung nicht, deshalb ist hier nichts abgezogen. Der Wert liegt insoweit eher zu hoch.');
  if (k.art === 'sachwert') sachwertErklaerung(sw, out.hinweise);
  if (et) erbbauHinweise(et, out.hinweise, E.rnd_jahre);
  const s = schluss(out, E, k.wert, (k.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert') + ' nach BelWertV (maßgeblich ohne Ertragswert' + (vermietet ? ', vorläufig ohne Abzug für die Vermietung' : '') + ')', vermietet ? '§ 4 Abs. 2 Satz 1 und 2 BelWertV' : '§ 4 Abs. 2 BelWertV', null, vw);
  Object.assign(out, { verfuegbar: true, beleihungswert: s.bwG, basis: k.art + '_4_2', vorlaeufig_vermietung: vermietet,
    verkehrswert: vw, verkehrswert_verfahren: E.verkehrswert_verfahren || null, verhaeltnis_zum_verkehrswert_pct: vw ? r2(s.bwG / vw * 100) : null, sachwert: sw, vergleichswert: vgO, ertragswert: null });
  Object.assign(out.rechenweg, { ertrag: null, sach: sw ? sw.rechenweg : null, vergleich: vgO ? vgO.rechenweg : null });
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
    + 'Ihr Sicherheitsabschlag von mindestens 10 % trifft nur die baulichen Anlagen (§ 16 Abs. 2), dazu begrenzt sie die Außenanlagen auf 5 % (§ 16 Abs. 1 Satz 4). '
    + 'Ohne einen Abschlag für die Marktlage läge der Sachwert nach BelWertV hier bei ' + de(vor) + ' €, '
    + (vor > sb ? 'also über dem Sachwert des Berichts (' + de(sb) + ' €). ' : 'nur ' + pct((sb - vor) / sb * 100) + ' unter dem Sachwert des Berichts (' + de(sb) + ' €). ')
    + 'Deshalb verlangt die Verordnung zu prüfen, ob die regionale Marktlage einen Abschlag vom Sachwert erfordert (§ 4 Abs. 2 Satz 4). Der Sachwertfaktor unter 1 belegt das, '
    + 'angesetzt ist der Abschlag in derselben Höhe. Über dem Marktwert darf der Beleihungswert ohnehin nie liegen (§ 16 Abs. 2 Satz 3 PfandBG).');
}
/* v7070 · § 21 BelWertV und § 13 Abs. 2 PfandBG: was die Bank am Erbbaurecht selbst prueft.
   v7100 · Kundentext nach der Recherche 6.7, § 13 Abs. 2 PfandBG mit BEIDEN Grenzen: Tilgung spaetestens zehn Jahre vor
   Ablauf UND nicht laenger als die wirtschaftliche Abschreibung des Bauwerks (hier die Restnutzungsdauer). */
function erbbauHinweise(et, hinweise, rnd) {
  const rlz = n(et.restlaufzeit), r = n(rnd);
  hinweise.push('Erbbaurecht: Die Bank geht vom Wert bei Volleigentum aus und zieht ab, was der Vertrag nimmt: den Boden, der bei Ablauf an den Eigentümer zurückfällt, '
    + 'einen Abschlag für die allgemeinen Nachteile des Erbbaurechts und den Erbbauzins, wenn er auch nach einer Versteigerung weiter zu zahlen ist. '
    + 'Angesetzt ist hier der kleinste übliche Abschlag (10 % des Bodenwerts ' + de(r0(et.bodenwert || 0)) + ' €). Die Bank kann mehr abziehen (Auslegung der Aufsicht zu § 21 BelWertV).');
  if (rlz > 0) {
    const g1 = Math.max(0, rlz - 10), g = r != null && r > 0 ? Math.min(g1, r) : g1;
    hinweise.push('Restlaufzeit ' + de(rlz) + ' Jahre: Pfandbrieffähig ist das Darlehen nur, wenn die planmäßige Tilgung spätestens zehn Jahre vor Ablauf des Erbbaurechts endet und nicht länger dauert als die wirtschaftliche Abschreibung des Hauses, '
      + 'hier also nach höchstens ' + de(g) + ' Jahren (Restlaufzeit minus zehn Jahre: ' + de(g1) + (r != null && r > 0 ? ', Restnutzungsdauer: ' + de(r) : '') + ', § 13 Abs. 2 PfandBG). '
      + 'Die Bank prüft außerdem im Erbbaurechtsvertrag, ob der Grundstückseigentümer der Belastung zustimmen muss (§ 5 ErbbauRG), die Entschädigung bei Ablauf und den Heimfall.');
  }
}

/** Beleihungsauslauf und Kleindarlehen (§ 14 PfandBG, § 24 BelWertV), fuer Ertrags- und Eigennutzungsweg gleich.
 *  v7100 · vorlast: kapitalisierter Erbbauzins, der nur Vorlast ist, zaehlt gegen die 60-%-Grenze und gegen die 600.000 €. */
function auslaufUndKlein(darlehen, wertG, anteilGew, vorlast) {
  const darl = n(darlehen), vl = n(vorlast) || 0;
  const g60 = wertG * BELWERTV.beleihungsgrenze - vl;
  const auslauf = (darl != null && darl > 0 && wertG > 0) ? {
    darlehen: r0(darl), auslauf_pct: r2(darl / wertG * 100),
    grenze_60_eur: r0(g60), vorlast: vl ? r0(vl) : null,
    ueber_60: darl > g60,
    text: 'Beleihungsauslauf ' + pct(darl / wertG * 100) + ' (Darlehen ' + de(darl) + ' € / Beleihungswert ' + de(wertG) + ' €). '
      + (darl > g60 ? 'Über der 60-%-Grenze des § 14 PfandBG (' + de(r0(g60)) + ' €' + (vl ? ' nach Abzug der Vorlast ' + de(r0(vl)) + ' €' : '') + ') - der Teil darüber ist nicht pfandbrieffähig, gilt bei der Bank also nicht als erstrangiger Realkredit.'
        : 'Innerhalb der 60-%-Grenze des § 14 PfandBG' + (vl ? ' (' + de(r0(g60)) + ' € nach Abzug der Vorlast)' : '') + '.'),
  } : null;
  const kleinOk = darl != null && darl + vl <= BELWERTV.kleindarlehen_eur && anteilGew <= BELWERTV.kleindarlehen_gewerbe_max;
  const klein = darl != null && darl > 0 ? {
    moeglich: kleinOk,
    text: kleinOk
      ? 'Darlehen bis 600.000 €: die Bank darf eine vereinfachte Wertermittlung statt eines Gutachtens verwenden (§ 24 BelWertV), sofern keine weiteren Vorlasten bestehen.'
      : (darl + vl > BELWERTV.kleindarlehen_eur ? 'Darlehen' + (vl ? ' mit Vorlasten' : '') + ' über 600.000 €: die Bank braucht ein Beleihungswertgutachten (§ 5 BelWertV).' : 'Gewerbeanteil über einem Drittel des Rohertrags: keine vereinfachte Wertermittlung nach § 24.'),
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
function eigennutzungWeg(E, out, parameter) {
  const typ = eigennutzungsBasis(E.objektart);
  if (!typ) return null;
  const et = (E.erbbaurecht && E.erbbaurecht.teile) || null;   /* v7070 · § 21 */
  const ezS = et ? erbbauZinsSach(E, et, parameter) : null;
  const sw = sachwertBel(E.sachwert, E.bodenwert, { erbbau: et, marktabschlag: true, objektart: E.objektart, rnd: E.rnd_jahre, erbbau_zins: ezS });
  const vgO = vergleichBel(E.vergleichswert, et, { rnd: E.rnd_jahre, erbbau_zins: ezS });
  const vg = vgO ? vgO.wert : null;
  const kSw = sw ? { art: 'sachwert', wert: sw.wert } : null;
  const kVg = vg != null ? { art: 'vergleichswert', wert: vg } : null;
  const fuehrt = typ === 'haus' ? (kSw || kVg) : (kVg || kSw);
  if (!fuehrt) return null;
  const kontroll = fuehrt === kSw ? kVg : kSw;
  const vw = n(E.verkehrswert);
  const name = fuehrt.art === 'sachwert' ? 'Sachwert' : 'Vergleichswert';
  out.hinweise.push('Selbst genutzt: bei ' + (typ === 'haus' ? 'Ein- und Zweifamilienhäusern' : 'Eigentumswohnungen') + ' darf sich die Bank am '
    + name + ' orientieren, wenn das Objekt zweifelsfrei zur Eigennutzung taugt und dauerhaft nachgefragt wird (§ 4 Abs. 2 BelWertV). '
    + (fuehrt.art === 'sachwert' ? 'Angesetzt mit 10 % Sicherheitsabschlag auf die Herstellungskosten und die Außenanlagen (§ 16 Abs. 2)'
      + (sw && sw.marktabschlag > 0 ? ' und dem Abschlag für die regionale Marktlage in Höhe des Sachwertfaktors (§ 4 Abs. 2 Satz 4).' : '.')
      : 'Angesetzt mit Sicherheitsabschlag auf den amtlichen Vergleichswert (§ 19).'));
  if (fuehrt.art === 'sachwert') sachwertErklaerung(sw, out.hinweise);
  if (et) erbbauHinweise(et, out.hinweise, E.rnd_jahre);
  const kon = kontroll ? { art: kontroll.art, wert: kontroll.wert, abweichung_pct: r2((kontroll.wert - fuehrt.wert) / fuehrt.wert * 100), besondere_pruefung: false } : null;
  const s = schluss(out, E, fuehrt.wert, name + ' nach BelWertV (maßgeblich bei Eigennutzung)', '§ 4 Abs. 2 BelWertV', kon, vw);
  if (out.rechenweg.ergebnis.zeilen.some((z) => /^− Begrenzung auf den Verkehrswert/.test(z.pos))) out.hinweise.push('Gedeckelt auf den Verkehrswert des Berichts (' + de(vw) + ' €), der Beleihungswert darf den Marktwert nicht übersteigen (§ 16 Abs. 2 PfandBG).');
  const { auslauf, klein } = auslaufUndKlein(E.darlehen, s.bwG, 0, s.vorlast);
  Object.assign(out, { verfuegbar: true, eigennutzung: true, beleihungswert: s.bwG, basis: fuehrt.art + '_4_2',
    verkehrswert: vw, verkehrswert_verfahren: E.verkehrswert_verfahren || null, verhaeltnis_zum_verkehrswert_pct: vw ? r2(s.bwG / vw * 100) : null,
    sachwert: sw, vergleichswert: vgO, ertragswert: null,
    kontrolle: kon,
    auslauf, kleindarlehen: klein });
  Object.assign(out.rechenweg, { ertrag: null, sach: sw ? sw.rechenweg : null, vergleich: vgO ? vgO.rechenweg : null });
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
  if (E.eigennutzung === true) { const eig = eigennutzungWeg(E, out, parameter); if (eig) return eig; }   /* v5130 KK6 · § 4 Abs. 2 */
  const rnd = n(E.rnd_jahre), bw = n(E.bodenwert);
  /* v7100 · § 21 BelWertV: auch im Ertragsweg erst das Volleigentum (mit Bodenwertverzinsung und Bodenwert), dann die
     Abschlaege 1 bis 3 mit dem Kapitalisierungszins, der Erbbauzins in schluss(). Bis v7099 stand der vertragliche
     Erbbauzins statt der Bodenwertverzinsung (Kapitalisierung mit 5,5 % statt hoechstens 5 %, ohne Abschlag 3). */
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
  if (!einh.length && !reGew) return ohneErtragswert(E, out, 'Kein Rohertrag im Bericht', parameter);
  if (!(rnd > 0)) return ohneErtragswert(E, out, 'Keine Restnutzungsdauer im Bericht', parameter);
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
  /* v7100 · Anlage 1: 0,8 % bei Hallen und einfachem Gewerbe, sonst 0,5 % (Wohngebaeude und Gewerbe mittleren Standards).
     Die 0,4 % fuer hochwertige Buero- und Handelsflaechen setzt DealPilot nicht an, der Standard ist im Bericht nicht belegt. */
  const instSatz = /halle|lager|produktion|werkstatt/i.test(String(E.objektart || '')) ? BELWERTV.instandhaltung_einfach_hk : BELWERTV.instandhaltung_wohnen_hk;
  const instMin = hkOhneBnk ? instSatz * hkOhneBnk : 0;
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
  if (teileBekannt && instMin > (instM || 0)) hinweise.push('Instandhaltung auf den Mindestsatz ' + pct(instSatz * 100) + ' der Herstellungskosten ohne Baunebenkosten angehoben (Anlage 1 BelWertV): ' + de(r0(instMin)) + ' € statt ' + de(r0(instM || 0)) + ' €.');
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
    const verz = bwT * zins / 100;
    const ndMax = ndMaxBelWertV(E.objektart, name);   /* v7100 · Anlage 2 je Nutzungsart */
    const nT = Math.min(rnd, ndMax);
    const V = vervielfaeltiger(zins, nT);
    /* v5621 · § 13 Abs. 1: traegt das Gebaeude keinen eigenen Ertrag, gilt nur der Bodenwert - nie ein negativer Gebaeudewert */
    const geb = Math.max(0, (reinT - verz) * V);
    teile.push({ nutzung: name, anteil: r2(anteil * 100), zins_pct: zins, rnd_jahre: nT, reinertrag: r0(reinT),
      bodenwertverzinsung: r0(verz), gebaeudereinertrag: r0(reinT - verz), vervielfaeltiger: r2(V), gebaeudeertragswert: r0(geb), nd_max: ndMax, _v: V });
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
  /* v7100 · § 13 Abs. 1 Satz 4 (Recherche 6.6): traegt das Gebaeude keinen eigenen Ertrag, ist nur der Bodenwert anzusetzen,
     abgezinst vom Zeitpunkt, an dem das Grundstueck unbebaut zur Verfuegung stuende (frueheste Freilegung: Ende der RND),
     mit dem Kapitalisierungszins. Bis v7099 stand der volle, nicht abgezinste Bodenwert. Die Abbruchkosten kennen wir nicht. */
  const keinErtrag = teile.length > 0 && teile.every((t) => t.gebaeudereinertrag <= 0);
  const p131 = (keinErtrag && bw && rnd > 0) ? { rnd_jahre: rnd, zins_pct: zW, faktor: vAb(zW, rnd), bodenwert: bw, bodenwert_abgezinst: r0(bw * vAb(zW, rnd)) } : null;
  const ewOhne13 = r0(gebEW + (p131 ? p131.bodenwert_abgezinst : (bw || 0)));
  let ewBel = ewOhne13, p13 = null;
  if (!p131 && bw && rnd != null && rnd < 30) {
    const bodenRnd = teile.reduce((a, t) => a + t.bodenwertverzinsung * t.vervielfaeltiger, 0);
    ewBel = r0(gebEW + bodenRnd);
    p13 = { angewandt: true, rnd_jahre: rnd, bodenwert: bw, bodenanteil_ueber_rnd: r0(bodenRnd), ertragswert_ohne_regel: ewOhne13,
            text: 'Restnutzungsdauer unter 30 Jahren (§ 13 Abs. 2 BelWertV): der Bodenwertanteil am Reinertrag ist nur über die Restnutzungsdauer kapitalisiert ('
              + de(r0(bodenRnd)) + ' € statt Bodenwert ' + de(bw) + ' €). Die Verordnung erlaubt stattdessen, die abgezinsten Abbruchkosten abzuziehen. Die kennen wir nicht, die Bank wählt den Weg selbst.' };
    hinweise.push(p13.text);
  }
  if (p131) hinweise.push('Das Gebäude trägt beim Mindestzins keinen eigenen Ertrag: angesetzt ist nur der Bodenwert, abgezinst über die Restnutzungsdauer von ' + de(rnd)
    + ' Jahren mit ' + pct(zW) + ' (' + de(p131.bodenwert_abgezinst) + ' € statt ' + de(r0(bw)) + ' €), weil das Grundstück erst nach dem Abbruch frei wird (§ 13 Abs. 1 BelWertV). '
    + 'Die Abbruchkosten gehen davon noch ab. Die kennen wir nicht, die Bank setzt sie nach der Besichtigung an.');
  else if (teile.some((t) => t.gebaeudereinertrag <= 0)) hinweise.push('Ein Teil des Gebäudes trägt beim Mindestzins keinen eigenen Ertrag, dort zählt nur der Boden (§ 13 Abs. 1 BelWertV).');
  /* v7100 · Erbbaurecht im Ertragsweg: Abschlaege 1 bis 3 vom Ertragswert bei Volleigentum, Zins = Kapitalisierungszins.
     Gebaeude bei Ablauf: Barwert des Gebaeudereinertrags der Jahre nach Ablauf, V(n) - V(Restlaufzeit). */
  const ewVoll = ewBel;
  let ebE = null;
  if (et && n(et.restlaufzeit) > 0) {
    const rlz = n(et.restlaufzeit);
    const gebAbl = teile.reduce((a, t) => a + (t.rnd_jahre > rlz && t.gebaeudereinertrag > 0 ? t.gebaeudereinertrag * (t._v - vervielfaeltiger(t.zins_pct, rlz)) : 0), 0);
    ebE = erbbauAbschlaege(ewVoll, et, bw || n(et.bodenwert) || 0, { pct: zW, name: 'dem Kapitalisierungszins' }, gebAbl);
    ewBel = ebE.wert;
    erbbauHinweise(et, hinweise, rnd);
  }
  teile.forEach((t) => { delete t._v; });
  if (!et && !p131 && bw && ewBel > 0 && bw > ewBel / 2) hinweise.push('Der Bodenwert macht mehr als die Hälfte des Ertragswerts aus. Die Verordnung verlangt dafür eine besondere Begründung (§ 13 Abs. 3).');
  hinweise.push('Instandhaltungsrückstände, Baumängel und Bauschäden sind nicht abgezogen. Die Bank zieht sie nach der Besichtigung ab (§ 4 Abs. 3 BelWertV).');

  /* ── § 16 Sachwert mit Sicherheitsabschlag ── */
  const ezS = et ? erbbauZinsSach(E, et, parameter) : null;
  const swWeg = sachwertBel(sw, bw, { erbbau: et, objektart: E.objektart, rnd, erbbau_zins: ezS });   /* Kontrolle nach § 4 Abs. 1: ohne Marktabschlag des Abs. 2 Satz 4 */
  const swBel = swWeg ? swWeg.wert : null;
  /* ── § 19 Vergleichswert (nur amtlich) ── */
  /* v5621 · § 4 Abs. 1: Vergleichswert als Kontrolle nur bei Ein-/Zweifamilienhaus und Wohnungseigentum */
  const vglZulaessig = !/mfh|mehrfam|wgh|gewerb|geschaeft|geschäft|buero|büro/i.test(String(E.objektart || ''));
  const vgO = vglZulaessig ? vergleichBel(E.vergleichswert, et, { rnd, erbbau_zins: ezS }) : null;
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
  let basis = 'ertragswert';
  const vw = n(E.verkehrswert);
  const sch = schluss(out, E, ewBel, et ? 'Ertragswert des Erbbaurechts nach BelWertV (maßgeblich)' : 'Ertragswert nach BelWertV (maßgeblich)', '§ 4 Abs. 1 Satz 2 BelWertV',
    kontroll ? { art: kontroll.art, wert: kontroll.wert, abweichung_pct: abw, besondere_pruefung: pruefung } : null, vw);
  const wertGerundet = sch.bwG;
  if (out.rechenweg.ergebnis.zeilen.some((z) => /^− Begrenzung auf den Verkehrswert/.test(z.pos))) { basis = 'marktwert_deckel'; hinweise.push('Gedeckelt auf den Verkehrswert des Berichts (' + de(vw) + ' €): der Beleihungswert darf den Marktwert nicht übersteigen (§ 16 Abs. 2 PfandBG).'); }

  /* ── Beleihungsauslauf ── */
  const { auslauf, klein } = auslaufUndKlein(E.darlehen, wertGerundet, anteilGew, sch.vorlast);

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
      mindestzins_wohnen: mzW, mindestzins_gewerbe: mzG, rnd_jahre: rnd, teile, ertragswert_bericht: n(E.ertragswert_bericht), paragraf_13_2: p13, ertragswert_ohne_13_2: ewOhne13,
      paragraf_13_1: p131 ? Object.assign({}, p131, { faktor: Math.round(p131.faktor * 10000) / 10000 }) : null, wert_volleigentum: ewVoll,
      erbbau: ebE ? { abschlag1: ebE.abschlag1, abschlag2: ebE.abschlag2, abschlag3: ebE.abschlag3, abzinsfaktor: ebE.abzinsfaktor, zins_pct: ebE.zins_pct, bodenwert: ebE.bodenwert } : null },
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
    zz('− ' + vor + 'Verzinsung des Bodenwerts', t.bodenwertverzinsung, de(r0((bw || 0) * t.anteil / 100)) + ' € × ' + pct(t.zins_pct) + ' (Bodenwert ' + (mehr ? 'anteilig ' : '') + 'mal Kapitalisierungszins)', '§ 9 Abs. 2 BelWertV');
    zz('= ' + vor + 'Reinertrag der baulichen Anlage', t.gebaeudereinertrag, '', '§ 9 Abs. 2 BelWertV', { summe: true });
    zz('× Vervielfältiger', null, 'Kapitalisierungszins ' + pct(t.zins_pct) + ', Restnutzungsdauer ' + de(t.rnd_jahre, Number.isInteger(t.rnd_jahre) ? 0 : 1) + ' Jahre'
      + (t.nd_max < rnd ? ' (höchstens ' + de(t.nd_max) + ' Jahre nach Anlage 2)' : ''), t.nd_max < rnd ? '§ 12 Abs. 1 und 2, Anlage 2 BelWertV' : '§ 12 Abs. 1 BelWertV', { faktor: t.vervielfaeltiger });
    zz('= ' + vor + 'Ertragswert der baulichen Anlage', t.gebaeudeertragswert, t.gebaeudereinertrag <= 0 ? 'kein eigener Ertrag des Gebäudes, nur der Bodenwert zählt' : '', t.gebaeudereinertrag <= 0 ? '§ 13 Abs. 1 BelWertV' : '§ 12 Abs. 1 BelWertV', { summe: true });
  });
  if (p13) zz('+ Bodenwertanteil über die Restnutzungsdauer', p13.bodenanteil_ueber_rnd, 'Restnutzungsdauer unter 30 Jahren: Bodenwertverzinsung nur über die Restnutzungsdauer kapitalisiert statt Bodenwert ' + de(bw) + ' €', '§ 13 Abs. 2 BelWertV');
  else if (p131) zz('+ Bodenwert, abgezinst', p131.bodenwert_abgezinst, 'das Gebäude trägt keinen Ertrag: Bodenwert ' + de(r0(bw)) + ' € abgezinst über die Restnutzungsdauer von ' + de(rnd) + ' Jahren mit ' + pct(zW) + ' (Faktor ' + de(p131.faktor, 4) + '). Abbruchkosten nicht abgezogen, sie sind nicht bekannt', '§ 13 Abs. 1 BelWertV');
  else zz('+ Bodenwert', r0(bw || 0), et ? 'wie bei Volleigentum. Was das Erbbaurecht davon nimmt, steht unten' : 'wie im Bericht', '§ 8 Abs. 3, § 15 BelWertV');
  if (ebE) {
    zz('= Ertragswert bei Volleigentum nach BelWertV', ewVoll, '', '§ 8 BelWertV', { summe: true });
    ebE.zeilen.forEach((zl, i) => { ez.push(zl); ef.push(ebE.fund[i]); });
    zz('= Ertragswert des Erbbaurechts nach BelWertV', ewBel, 'ohne den Erbbauzins, er folgt im Ergebnis', '§ 21 BelWertV', { summe: true });
  } else zz('= Ertragswert nach BelWertV', ewBel, '', '§ 8 BelWertV', { summe: true });
  Object.assign(out.rechenweg, {
    ertrag: { zeilen: ez, fundstellen: ef },
    sach: swWeg ? swWeg.rechenweg : null,
    vergleich: vgO ? vgO.rechenweg : null,
  });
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
