/* ═══════════════════════════════════════════════════════════════════════
   lib/lzs_rnd_anpassung.js · v7440 — RND-ANPASSUNG DES LIEGENSCHAFTSZINSES
   (Stufe N, DealPilot-Anpassung, § 33 ImmoWertV)

   Marcel 10.12.2026 auf die Erklaerung, dass der amtliche Zins bei deutlich
   abweichender Restnutzungsdauer den Ertragswert zu hoch treibt: „recherchier
   das mal ob das richtig ist wenn wir das machen. wenn das so ist ja".
   Recherche: Dateien/Konzepte/LZS-Anpassung-Modellabweichung-2026-12-10.md
     § 33 ImmoWertV  Eignung pruefen und bei Abweichungen ANPASSEN
     § 9 Abs. 1 S. 3 Umrechnungskoeffizienten, Zu-/Abschlaege oder „in anderer
                     geeigneter Weise"; ImmoWertA 9.(1): auch geeignete
                     statistische Methoden, keine Doppelberuecksichtigung
     § 9 Abs. 3      geschaetzt nur mit dokumentierter Grundlage
     § 10            Modellkonformitaet: Satz, GND, RND-Modell bleiben

   REGEL (Auftrag v7440, Variante A der Konzeptdatei)
     1. Nur Mehrfamilienhaeuser: Zweig mfh* oder dreifh* (Wohnhaus mit
        mindestens 3 Einheiten, gewerblicher Anteil wie der Satz), Objekt nicht
        nachweislich unter 3 Wohneinheiten.
     2. Nur wo der Satz selbst KEINE RND-Funktion, kein RND-Band und keine
        Umrechnung fuehrt (form konstante, keine korrekturen) - sonst rechnet
        schon lib/lzs_anpassung.js bzw. die Zweigwahl, nichts doppelt.
     3. Nur wenn der Satz eine Ø RND seiner Stichprobe nennt
        (modellansaetze.restnutzungsdauer_mittel bzw. rnd_jahre).
     4. Ausloeser: |RND Objekt - Ø RND| > 20 Jahre (wie K7 und die Modellpruefung).
     5. LZS_angepasst = LZS + s * (RND' - Ø RND), RND' = RND im Lernbereich der
        Steigung (nie extrapoliert), gedeckelt auf ±0,5 Prozentpunkte bzw. die
        halbe Standardabweichung des Satzes, wenn die kleiner ist.
     6. Richtung nur, soweit die Gegenprobe sie traegt (lzs-rnd-anpassung.json
        richtung.nach_oben / nach_unten).
     7. Die Miete wird NICHT zusaetzlich angepasst (Doppelberuecksichtigung), nur
        ein Hinweis. Eine eigene Angabe des Nutzers schlaegt die Anpassung (sie
        kommt hier gar nicht an: WertParameterService liefert dann Stufe E).
   Steigung, Lernbereich und Gegenprobe: tools/lzs-rnd-anpassung-ableiten.mjs
   -> lib/data/lzs-rnd-anpassung.json (nach jeder Ernte ueber formeln-nachlernen).
   Pruefer: tools/lzs-rnd-anpassung-pruefen.mjs.
   ═══════════════════════════════════════════════════════════════════════ */
import { readFileSync } from 'node:fs';
import { dekodiere } from './zweigwahl.js';
import { modellDurchschnitte } from './modellpruefung.js';

let _D;
export function lzsRndAnpassungDaten() {
  if (_D === undefined) {
    try { _D = JSON.parse(readFileSync(new URL('./data/lzs-rnd-anpassung.json', import.meta.url), 'utf8')); }
    catch (e) { _D = null; }
  }
  return _D;
}

const zahl = (v) => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const de = (x, st = 2) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st });
const de1 = (x) => (Math.round(Number(x) * 10) / 10).toLocaleString('de-DE', { maximumFractionDigits: 1 });

export const ETIKETT = 'N, DealPilot-Anpassung';
export const istMfhZweig = (zweig) => /^(dreifh|mfh)/.test(String(dekodiere(zweig).art || ''));

/**
 * @param {object} o
 * @param {object} o.satz        Registersatz des verwendeten Zinses
 * @param {number} o.wert_pct    amtlicher Zins dieses Satzes (%)
 * @param {number} o.rnd         Restnutzungsdauer des Objekts (Jahre), dieselbe wie im Ertragswert
 * @param {number} [o.einheiten] Wohneinheiten des Objekts
 * @param {object} [o.daten]     lzs-rnd-anpassung.json (Pruefer setzen eigene)
 * @returns {object} { angepasst:false, grund } oder die Anpassung (art 'rnd_dealpilot')
 */
export function lzsRndAnpassung({ satz, wert_pct, rnd, einheiten = null, daten } = {}) {
  const D = daten === undefined ? lzsRndAnpassungDaten() : daten;
  const nein = (grund) => ({ angepasst: false, art: 'rnd_dealpilot', grund });
  if (!D || !D.eingeschaltet) return nein('nicht_eingeschaltet');
  const basis = zahl(wert_pct);
  if (!satz || basis === null) return nein('kein_satz');
  if (satz.kennzahl && satz.kennzahl !== 'liegenschaftszinssatz') return nein('kein_zins');
  if (!istMfhZweig(satz.zweig)) return nein('kein_mfh');
  const we = zahl(einheiten);
  if (we !== null && we > 0 && we < 3) return nein('unter_3_einheiten');
  const form = (satz.formel && satz.formel.form) || 'konstante';
  if (form !== 'konstante') return nein('funktion_des_ausschusses');
  if (Array.isArray(satz.korrekturen) && satz.korrekturen.length) return nein('umrechnung_des_ausschusses');
  const dz = dekodiere(satz.zweig);
  if (dz.rnd_von != null || dz.rnd_bis != null) return nein('rnd_band_des_ausschusses');
  const rSatz = modellDurchschnitte(satz.modellansaetze).rnd;
  if (rSatz == null) return nein('keine_rnd_im_satz');
  const r = zahl(rnd);
  if (r === null || r <= 0) return nein('rnd_objekt_fehlt');
  const ab = r - rSatz;
  if (Math.abs(ab) <= Number(D.ausloeser_jahre || 20)) return nein('unter_ausloeser');
  const rich = D.richtung || {};
  if (ab > 0 && !rich.nach_oben) return nein('richtung_nicht_getragen');
  if (ab < 0 && !rich.nach_unten) return nein('richtung_nicht_getragen');
  const s = zahl(D.steigung_pp_je_jahr);
  if (s === null || s <= 0) return nein('keine_steigung');

  const lb = D.lernbereich || {};
  const rMin = zahl(lb.rnd_min), rMax = zahl(lb.rnd_max);
  let rGer = r;
  if (rMin !== null && rGer < rMin) rGer = rMin;
  if (rMax !== null && rGer > rMax) rGer = rMax;
  const gekappt = rGer !== r;
  const roh = s * (rGer - rSatz);
  const streu = zahl(satz.streuung) ?? zahl(satz.belege && satz.belege[0] && satz.belege[0].standardabweichung);
  const dPp = zahl(D.deckel_pp) ?? 0.5, dAnt = zahl(D.deckel_streuung_anteil) ?? 0.5;
  const deckel = (streu !== null && streu > 0) ? Math.min(dPp, dAnt * streu) : dPp;
  const deckelAusStreuung = streu !== null && streu > 0 && dAnt * streu < dPp;
  const delta = Math.max(-deckel, Math.min(deckel, roh));
  const gedeckelt = Math.abs(roh) > deckel + 1e-9;
  const zins = Math.round((basis + delta) * 100) / 100;
  if (Math.abs(zins - basis) < 1e-9) return nein('ohne_wirkung');
  /* Wenn die Kappung auf den Lernbereich die Richtung umdreht (Satz selbst ausserhalb), keine Anpassung */
  if (Math.sign(delta) !== Math.sign(ab)) return nein('ausserhalb_lernbereich');

  const n = (D.daten && D.daten.saetze) || null;
  const fund = [satz.gaa_name, satz.berichtsjahr ? 'Grundstücksmarktbericht ' + satz.berichtsjahr : null].filter(Boolean).join(', ');
  const kurz = 'Liegenschaftszins ' + de(zins) + ' % (amtlich ' + de(basis) + ' %, DealPilot-Anpassung an die Restnutzungsdauer: Objekt '
    + de1(r) + ' Jahre, Kauffälle im Mittel ' + de1(rSatz) + ' Jahre, § 33 ImmoWertV). Eine eigene Angabe ist genauer.';
  const herleitung = 'Abgeleitet aus ' + (n ? n + ' ' : '') + 'amtlichen Liegenschaftszinssätzen für Mehrfamilienhäuser: '
    + (ab > 0 ? 'eine längere' : 'eine kürzere') + ' Restnutzungsdauer geht dort mit einem ' + (ab > 0 ? 'höheren' : 'niedrigeren') + ' Zins einher, im Mittel '
    + de(s, 3) + ' Prozentpunkte je Jahr.'
    + (gekappt ? ' Gerechnet bis ' + de1(rGer) + ' Jahre, so weit reichen die ausgewerteten Kauffälle.' : '')
    + (gedeckelt ? ' Die Anpassung ist auf ' + de(deckel) + ' Prozentpunkte begrenzt'
      + (deckelAusStreuung ? ' (die halbe Streuung des Satzes).' : '.') : '')
    + ' Die Miete wird nicht zusätzlich angepasst, weil Restnutzungsdauer und Miete zusammenhängen (keine Doppelberücksichtigung, ImmoWertA 9.(1)).';
  return {
    angepasst: true, art: 'rnd_dealpilot', etikett: ETIKETT, stufe_anpassung: 'N',
    basis_pct: basis, zins_pct: zins, delta_pp: Math.round(delta * 10000) / 10000, form,
    steigung_pp_je_jahr: s, rnd_objekt: r, rnd_satz: rSatz, rnd_gerechnet: rGer, gekappt_lernbereich: gekappt,
    gedeckelt, deckel_pp: deckel, streuung_pp: streu,
    schritte: [{ merkmal: 'Restnutzungsdauer', auspraegung: de1(r) + ' Jahre (Kauffälle Ø ' + de1(rSatz) + ' Jahre)', wirkung: 'pp',
      wert: Math.round(delta * 10000) / 10000, interpoliert: false, vor_pct: basis, nach_pct: zins, fundstelle: 'DealPilot-Anpassung (Stufe N)' }],
    offen: [], fundstelle: fund,
    kurz, herleitung, text: kurz + ' ' + herleitung,
    eingabe: { restnutzungsdauer: r, einheiten: we },
  };
}

export default { lzsRndAnpassung, lzsRndAnpassungDaten, istMfhZweig, ETIKETT };
