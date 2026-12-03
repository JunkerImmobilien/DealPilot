// CrossCheckService.js — Sachwert- & Ertragswertverfahren als PLAUSIBILITÄTS-QUERCHECK
// zum Vergleichswert. Vereinfachte, transparente Umsetzung nach ImmoWertV-Logik
// (indikativ, KEIN Gutachten): alle Annahmen als Konstanten dokumentiert und im
// Output unter assumptions ausgewiesen. Reine Rechnung — keine API-Kosten.
import { round } from '../lib/stats.js';
/* v1099-WQL · Der Weg zur Quelle - fuer den Fall, dass wir keinen Wert
   haben. Dann ist der Link die einzige Auskunft, die wir geben koennen. */
import { quelleFuer, quellenSatz } from '../lib/quellen_links.js';
/* WKERN-1 · Ertragswert wird nicht mehr hier gerechnet, sondern im gemeinsamen
 * Kern. Zwei Ertragswerte im selben Bericht waeren zwei Wahrheiten. */
import { ErtragswertService } from './ErtragswertService.js';
import { stellplatzErtrag } from '../lib/zusatz_einnahmen.js';   /* v3670 */
/* WNHK-4 */
import { sachwert as nhkSachwert, NHK_2010 } from '../lib/nhk2010.js';
import { pruefeModell, mieteModellkonform, modellDurchschnitte } from '../lib/modellpruefung.js';   /* v2595, v2600 */
import { barwertAbweichung } from '../lib/immowertv.js';   /* v2600 · E2 */
import { kappungFuer, erhoehungspfad558, ausschluss558 } from '../lib/kappung.js';   /* v2993, v3140 */
import { baupreisindexAm } from '../lib/baupreisindex.js';   /* v2996 */
import { stichtagAus } from '../lib/stichtag.js';
import { mitRegisterStichtag } from '../lib/ausschuss_register.js';   /* v3010 · Jahrgang zum Stichtag */   /* v3010 · Wertermittlungsstichtag an einer Stelle */
/* ══ v1968 · HIER STAND EIN TOTER IMPORT ══════════════════════════════

     import { restnutzungsdauer as anlage2Rnd } from '../lib/anlage2.js';

   `anlage2Rnd` kam in dieser Datei GENAU EINMAL vor: in der Importzeile.
   Gerechnet wird seit v1816 ueber `rndEinheitlich` (Zeile darunter).

   Er stand damit genau an der Stelle, die CLAUDE.md mit „Eine
   Restnutzungsdauer fuer alle Verfahren" meint — und sah aus wie ein
   zweiter Weg, der noch benutzt wird. Wer hier sucht, welchen Kern der
   Sachwert fragt, fand zwei Kandidaten.

   Die Zieldatei lib/anlage2.js bleibt: lib/rnd-einheitlich.js und
   lib/immowertv.js importieren sie und rufen sie auch. */
import { restnutzungsdauerEinheitlich as rndEinheitlich } from '../lib/rnd-einheitlich.js'; /* v1816 */
import { fuehrendesVerfahren, verfahrenMitIrw } from '../lib/verfahrenswahl.js';   /* v3010: angepassterZins gestrichen */   /* v1061-WVER-1, v2660: verfahrenMitIrw */
import { vergleichswertIrw, objektAusRef, EINGABE_ORT } from '../lib/vergleichswert_irw.js';   /* v2660 · E7 */
/* v1069-WSWF-1 · Sachwertfaktoren nach § 21 Abs. 3 ImmoWertV. */
/* v1073-WGAA-1 · Nicht mehr ein Modul, sondern der Aufloeser. Er
 * entscheidet nach dem Gemeindeschluessel, welcher Ausschuss zustaendig
 * ist, und gibt immer dieselbe Form zurueck. Kein Treffer heisst KEIN
 * WERT — nie ein Nachbarkreis, nie ein Landesmittel. */
import { sachwertfaktor as swfNachTabelle } from '../lib/gutachterausschuss.js';
/* v2241 · Gewerbe und Grundstueck: eine Quelle fuer die Objektart. */
import { istGewerbe, istGrundstueck, gewerbeArt, gewerbeAnlage3, gewerbeGndSchluessel } from '../lib/marktsegment.js';
import { gnd as gndNachArt, GND_TABELLE, gndNachAnlage1Belegt } from '../lib/immowertv.js';
import { schaetzung as rndSchaetzung } from '../lib/rnd-einheitlich.js';
/* v3242 · Stufe M (ETW ohne amtliche Grundlage): Kennzeichnung, Weg, Kontakt der Geschaeftsstelle */
import { STUFE_ANGEBOT, NAME_ANGEBOT, abschlagKurz, wegVergleichsfaktor } from '../lib/verfahrenswahl.js';
import { ladeKontakte, schluesselVon } from '../lib/sperren_anfragen.js';
import { LC as LAND_KURZ } from '../lib/register_deckung.js';
import { vergleichsmieteWohnung, bandWohnung, mietspiegelEndeHinweis, mietspiegelLageHinweis } from '../lib/mietanker.js';
import { wohnungszahl as msWohnungszahl, istHausArt as msIstHausArt } from '../lib/mietspiegel/naeherung.js';   /* D4 */   /* v3343 · Vergleichsmiete der Wohnung */
/* R7 · 30.11.2026 · Zweifamilienhaus = Wohngrundstueck mit bis zu zwei Wohnungen, kein Wohnungseigentum (§ 181 Abs. 2 BewG), also auch
   ein Haus (EFH, DHH, „mit Einliegerwohnung“) mit genau zwei Wohnungen. Fuer den NHK-Faktor 1,05 zaehlt zusaetzlich die Bauweise
   (nhk2010.js zfhKorrektur: nur freistehend, Typ 1.xx). */
function _istZfh(ref) {
  if (!ref) return false;
  if (ref.zweifamilienhaus === true) return true;
  const art = ref.property_subtype || ref.property_type;
  return msIstHausArt(art) && msWohnungszahl(art, ref.units) === 2;
}
let _kontakte = null;
/** Belegtes Funktionspostfach des Ausschusses (ausschuss_kontakte.json), sonst null - nie geraten. */
/* === v5300h2 · AUSSENANLAGEN NACH DEM MODELL DES AUSSCHUSSES (Habighorst 17, Marcel 30.11.2026) ===
   Der Sachwertfaktor gilt nur fuer das Modell, aus dem er stammt (§ 21 Abs. 3, § 10 ImmoWertV). Viele
   Modelle setzen die Aussenanlagen pauschal an (Herford: im Regelfall 6 %, 4 bis 8 %). Gerechnet wird
   weiter nur, was der Nutzer eintraegt (nhk2010.js aussenanlagen / aussenanlagen_pct). Neu ist die
   Auskunft: welchen Ansatz das Modell nennt, ob der eigene Ansatz in seiner Spanne liegt, und wenn
   nichts eingetragen ist, dass der Sachwert insoweit unter dem Modell liegt. Gelesen wird der Text
   des Satzes (modellansaetze.aussenanlagen_prozent, wortlaut, hinweis), nie geraten. */
function _pz(x) { const n = parseFloat(String(x).replace(',', '.')); return Number.isFinite(n) ? n : null; }
export function aussenanlagenModell(tab, sw) {
  if (!tab) return null;
  const m = tab.modellansaetze || {};
  const roh = m.aussenanlagen_prozent;
  const texte = [typeof roh === 'string' ? roh : '', m.wortlaut || '', tab.hinweis || ''].join(' ');
  let regel = typeof roh === 'number' ? roh : null, von = null, bis = null;
  const mSp = texte.match(/Au(?:ss|ß)enanlagen[^.]*?(\d+(?:,\d+)?)\s*%\s*\((\d+(?:,\d+)?)\s*(?:–|-|bis)\s*(\d+(?:,\d+)?)\s*%\)/);
  if (mSp) { if (regel == null) regel = _pz(mSp[1]); von = _pz(mSp[2]); bis = _pz(mSp[3]); }
  if (regel == null && von == null && typeof roh === 'string') {
    const mR = roh.match(/^(\d+(?:,\d+)?)\s*(?:–|-|bis)\s*(\d+(?:,\d+)?)\s*%/);
    const mE = roh.match(/^(\d+(?:,\d+)?)\s*%/);
    if (mR) { von = _pz(mR[1]); bis = _pz(mR[2]); } else if (mE) regel = _pz(mE[1]);
  }
  if (regel == null && von == null) return null;
  const pz = (n) => String(n).replace('.', ',');
  const modellText = (regel != null ? 'im Regelfall ' + pz(regel) + ' %' : '')
    + (von != null ? (regel != null ? ', Spanne ' : '') + pz(von) + ' bis ' + pz(bis) + ' %' : '');
  const angesetzt = !!(sw && sw.aussenanlagen_eur);
  const pctIst = sw && /^(\d+(?:[.,]\d+)?) %/.test(String(sw.aussenanlagen_herkunft || ''))
    ? _pz(String(sw.aussenanlagen_herkunft).match(/^(\d+(?:[.,]\d+)?)/)[1]) : null;
  const imRahmen = pctIst == null || von == null ? null : (pctIst >= von && pctIst <= bis);
  const satz = (angesetzt && sw.aussenanlagen_auto)
    ? 'Außenanlagen nach Modell des Gutachterausschusses (Regelfall ' + pz(pctIst != null ? pctIst : regel) + ' %), weil keine eigene Angabe vorliegt'
      + (von != null ? '. Spanne des Modells ' + pz(von) + ' bis ' + pz(bis) + ' %' : '') + '. Aufwändige oder einfache Außenanlagen bitte selbst eintragen.'
    : angesetzt
    ? 'Außenanlagen angesetzt mit ' + sw.aussenanlagen_herkunft + '. Modell des Gutachterausschusses: '
      + modellText + '.' + (imRahmen === false ? ' Der Ansatz liegt außerhalb der Spanne des Modells.' : '')
    : 'Das Modell des Gutachterausschusses setzt Außenanlagen ' + modellText + ' an. Ohne eigene Angabe '
      + 'sind sie hier nicht enthalten, der Sachwert liegt insoweit unter dem Modell. Eintragen unter Außenanlagen.';
  return { regel_pct: regel, spanne_pct: von != null ? [von, bis] : null, angesetzt, automatisch: !!(sw && sw.aussenanlagen_auto), ist_pct: pctIst, im_rahmen: imRahmen, satz };
}

function kontaktMail(ags, stelle) {
  try {
    if (!_kontakte) _kontakte = ladeKontakte();
    const land = LAND_KURZ[String(ags || '').replace(/\D/g, '').slice(0, 2)];
    const t = land ? _kontakte.index.get(schluesselVon(land, stelle)) : null;
    return (t && t.kontakt && (t.kontakt.email || t.kontakt.email_obere_stelle)) || null;
  } catch (e) { return null; }
}

// ---- Annahmen (dokumentiert, anpassbar) ----
const NHK_EFH_BGF = 835;          // NHK 2010, EFH Standardstufe 3, €/m² BGF
/* ═══ v1407 · DER BAUPREISINDEX WAR 5,7 PROZENT ZU HOCH ═══════════════════
   Hier stand `2.02` mit dem Vermerk „Destatis, gerundet". Gemessen am
   15.09.2026 sagen ZWEI unabhaengige amtliche Quellen etwas anderes — beide
   zum selben Stichtag 01.01.2026:

     Immobilienmarktbericht Hamburg 2026   1,911   (Basis Mai 2010 = 1)
     Grundstuecksmarktbericht Dortmund 2026 1,906

   Die beiden sind sich auf zwei Nachkommastellen einig; unsere Konstante lag
   5,7 Prozent darueber. Was das kostet, am Gebaeudesachwert gerechnet
   (NHK 835 EUR/m2 BGF, BGF = Wohnflaeche x 1,35):

     120 m2, RND 40/80    136.623 statt 129.250 EUR    +7.373
     150 m2, RND 60/80    256.168 statt 242.345 EUR   +13.823
     200 m2, RND 50/80    284.631 statt 269.272 EUR   +15.359

   Durchgehend 5,7 Prozent zu hoch — und zwar in die gefaehrliche Richtung:
   der Sachwert faellt zu gross aus, das Objekt sieht zu gut aus.

   WARUM 1,91 UND NICHT EINER DER BEIDEN WERTE: sie unterscheiden sich um
   0,26 Prozent, und ihre Basis ist minimal verschieden (Hamburg nennt
   ausdruecklich „Mai 2010", Dortmund keinen Monat). Auf zwei Stellen sind
   sie identisch. Eine dritte Stelle vorzutaeuschen, die die Quellen nicht
   hergeben, waere Scheingenauigkeit.

   UND DAS BLEIBT FALSCH, auch mit der besseren Zahl: eine KONSTANTE hat
   keinen Stichtagsbezug. Fuer einen Wertermittlungsstichtag in der
   Vergangenheit rechnet sie zwangslaeufig daneben. Der richtige Weg ist der
   Registerdatensatz — 33 Saetze fuehren den Index bereits, aber als
   FLIESSTEXT („Preisindizes des Statistischen Bundesamtes fuer den Neubau
   von Wohngebaeuden") statt als Zahl. Nur Hamburg hat ihn beziffert. Das
   ist dasselbe Muster wie bei der Gesamtnutzungsdauer vor v1338: der Wert
   steht da, aber nicht in einem Feld, das jemand abholen kann.
   Siehe Backlog B1 (2). */
/* v2996 · KEINE KONSTANTE MEHR: der Index zum Stichtag aus der Destatis-Tabelle (lib/baupreisindex.js).
   Bis v2995 hier 1,91 (Nov. 2025); zum 27.10.2026 galt August 2026 = 2,00 - Sachwert rund 4,7 % zu niedrig.
   Rueckfall 1,91 nur, falls die Tabelle fuer den Stichtag nichts hat (vor Nov. 2024). */
const BPI_RUECKFALL = 1.91;
/* v3005 · W7 · DER INDEX ZUM WERTERMITTLUNGSSTICHTAG DES BERICHTS (§ 36 Abs. 2 ImmoWertV),
   nicht zum heutigen Tag. Bis v3004 stand hier baupreisindexAm(new Date()) - richtig, solange
   der Stichtag der Berichtstag ist, falsch fuer einen zurueckliegenden Stichtag (z. B. Erwerb).
   Ohne eigenen Stichtag bleibt es der heutige Tag. */
const BPI = (stichtag) => { const x = baupreisindexAm(stichtag instanceof Date ? stichtag : new Date()); return x ? x.wert : BPI_RUECKFALL; };
/** Wertermittlungsstichtag aus den Parametern (`wertermittlungsstichtag`, ISO JJJJ-MM-TT oder
    TT.MM.JJJJ). Ungueltig oder in der Zukunft -> heute, mit `verworfen`. */
export function wertermittlungsstichtagAus(p) { return stichtagAus(p && p.wertermittlungsstichtag); }   /* v3010: lib/stichtag.js */
export function baupreisindexHeute() { return baupreisindexAm(new Date()) || { wert: BPI_RUECKFALL, stichtag: '2026-01-01', art: 'konstante' }; }
export const BAUPREISINDEX_KONSTANTE = baupreisindexHeute(); /* v1851: Rueckwaertsname; Aufrufer nehmen baupreisindexHeute() */
                                  // Quellen: IMB Hamburg 2026 (1,911),
                                  // GMB Dortmund 2026 (1,906)
const BGF_FAKTOR = 1.35;          // BGF ≈ Wohnfläche × 1,35 (EFH-Faustwert)
const GND_JAHRE = 80;             // Gesamtnutzungsdauer Wohngebäude
const RND_MIN = 10;               // Mindest-Restnutzungsdauer
const SACHWERTFAKTOR = 1.0;       // Marktanpassung (ohne lokale GAA-Daten neutral = 1,0)
const BWK_QUOTE = 0.23;           // Bewirtschaftungskosten inkl. Mietausfallwagnis, % v. Rohertrag
const LIEGENSCHAFTSZINS = 0.03;   // EFH-typisch 2,5–3,5 % -> 3,0 %
/* v955-etw: Der Zinssatz ist EFH-begruendet. Fuer Eigentumswohnungen liegen
 * Liegenschaftszinsen typischerweise HOEHER (3,5-5 %) — ein zu niedriger Zins
 * rechnet den Ertragswert nach OBEN. Der Hinweis steht im Output, damit niemand
 * die Zahl fuer eine Aussage haelt, die sie nicht ist. */

const _num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
/* v2600 · E1/E11 · BANDBREITE DER MARKTUEBLICHKEIT um den Anker (amtliche Miete, Ø Miete
   des Zinssatzes, sonst Angebotsmiete): ±20 %. DealPilot-Analyseparameter nach dem
   hessischen Leitfaden II (ZGGH 01/2024: tatsaechliche Miete hoechstens ±20 % von der
   ortsueblichen Vergleichsmiete) - KEINE gesetzliche Grenze; ImmoWertA 31 nennt keine Zahl.
   Marcel 21.10.2026 (E11): bei ±20 % bleiben. Bis v2595: min(amtlich, Angebot) x 0,7 bis
   max(...) x 1,15 (v2541; bis v2540 x 1,3). */
/* v2996 · die Fundstelle „hessischer Leitfaden II" war nicht verifiziert und stand im Kundentext.
   Die ImmoWertA nennt keine Zahl (31.2 a „Bandbreite marktueblich erzielbarer Ertraege"); der Obere
   Gutachterausschuss Niedersachsen arbeitet mit rund 10 %. Die 20 % sind eine DealPilot-Setzung. */
export const MIETBAND = Object.freeze({ pct: 20, art: 'DealPilot-Setzung (die ImmoWertA nennt keine Zahl), keine gesetzliche Grenze' });
const BAND_OBEN = 1 + MIETBAND.pct / 100;
/* v2600 · E2 · Szenarien der Restlaufzeit, wenn keine Laufzeit bekannt ist - ausdruecklich
   keine gesetzliche Annahme (Prompt: „Nicht erfinden … gekennzeichnete Szenarien 3/5/10 Jahre"). */
export const BOG_SZENARIEN_JAHRE = Object.freeze([3, 5, 10]);
/* v2790 · Punkt 2 · Bezugsgroesse der Mietabweichung, im Rechenweg genannt */
export const BOG_BASIS_TEXT = 'Differenz der Reinerträge, Bewirtschaftungskosten in beiden Ansätzen gleich (Ertragswertrichtlinie Anlage 3 Beispiel 1)';

/* v2488 · DIE BANDREGEL ALS EINE FUNKTION (Marcel 20.10.2026: jede Stufe baut auf
   derselben Basis wie der Bestand). Bis v2487 stand sie nur inline in compute();
   PotenzialService braucht sie je WOHNUNG. Band nach v2382: untere Kante =
   min(amtlich, Angebot) x 0,7, obere = max(...) x 1,3. Ist im Band -> Ist,
   darueber/darunter -> die Kante, ohne Ist -> die Vergleichsmiete. */
/* v2600 · E1 · ausserhalb des Bandes gilt der ANKER (die marktueblich erzielbare Miete),
   nicht mehr die Bandkante: ImmoWertA zu § 31 c) „vorlaeufiger Ertragswert auf Grundlage
   der marktueblich erzielbaren Ertraege"; die Abweichung geht als boG in die Rechnung
   (E2). `kante` bleibt als Auskunft. Herkunftscodes je Wohnung seit v2600:
   ist_im_band | ueber_band | unter_band | leer_marktueblich (bis v2595 obere_/untere_kante). */
export function mieteNachBand(istQm, band, refQm) {
  const lage = (istQm != null && band)
    ? (istQm > band.oben_qm ? 'ueber' : (istQm < band.unten_qm ? 'unter' : 'im_band')) : null;
  const fuehrt = istQm != null && (band == null || lage === 'im_band');
  const kante = lage === 'ueber' ? band.oben_qm : (lage === 'unter' ? band.unten_qm : null);
  const anker = (band && band.anker_qm > 0) ? band.anker_qm : refQm;
  return { qm: fuehrt ? istQm : anker, lage, fuehrt, kante, anker };
}
/** v2600 · Stufe N beim Namen: weg 'landesmittel' (v2611, E6) oder die Formel. */
export function nEtikett(p, formel = 'DealPilot-Formel', lm = null) {
  const f = (p && p.lzs_formel) || {};
  if (f.weg === 'landesmittel') {
    const n = Number(f.saetze);
    return (lm || 'DealPilot-Landesmittel') + (n > 0 ? ' aus ' + n + ' amtlichen Zinssätzen' : '');
  }
  return formel;
}
/** v2600 · Herkunftscode einer vermieteten Wohnung nach der Bandregel. */
export function herkunftNachBand(r) {
  return r.fuehrt ? 'ist_im_band' : (r.lage === 'ueber' ? 'ueber_band' : 'unter_band');
}

/* ══ v2600 · E2 · DIE MIETABWEICHUNG ALS boG BEZIFFERN ═══════════════════════
   Je Mietverhaeltnis ausserhalb des Bandes: Differenz Ist − Ansatz (€/Jahr) als Barwert
   ueber die Restlaufzeit der Abweichung, Zins = verwendeter Liegenschaftszins
   (Ertragswertrichtlinie Nr. 11.1, Anlage 3 Beispiel 1). Restlaufzeit, in dieser Rangfolge:
     Befristung / Kuendigungsverzicht bis (Vertragsdatum)   belegt
     „Abweichung erwartet noch n Jahre" (Eingabe)             nur fuer Underrent
   Overrent (Ist ueber dem Band) NUR mit belegter Laufzeit (BelWertV § 10, Fachpraxis: ein
   Mehrertrag ist nicht nachhaltig) - sonst nur Szenario. Ohne Laufzeit KEINE erfundene Dauer:
   Szenarien 3/5/10 Jahre, ausdruecklich keine gesetzliche Annahme, und der Ertragswert bleibt
   insoweit vorlaeufig. Die Dauer ist auf die Restnutzungsdauer begrenzt.
   posten: [{ nr, art, differenz_jahr, befristet_bis, kuendigungsverzicht_bis, abw_jahre }] */
/* v2993 · Underrent einer WOHNUNG ohne Vertragsdatum: Dauer und Barwert aus dem Erhoehungspfad
   nach § 558 BGB (lib/kappung.js) - ImmoWertA zu § 31 c: „Moeglichkeiten der Anpassung …
   (Mieterhoehungsmoeglichkeiten) sind zu beruecksichtigen". opts.kappung = kappungFuer(...).
   Gewerbe und Overrent unveraendert. */
export function mietabweichungBog(posten, lzsPct, rndJahre, stichtag, opts = {}) {
  const st = stichtag instanceof Date ? stichtag : new Date();
  const jahreBis = (d) => {
    if (!d) return null;
    const t = Date.parse(String(d).length === 7 ? d + '-01' : String(d));
    if (!Number.isFinite(t)) return null;
    const j = (t - st.getTime()) / (365.25 * 864e5);
    return j > 0 ? Math.round(j * 10) / 10 : 0;
  };
  const R = Number(rndJahre) > 0 ? Number(rndJahre) : null;
  const deckel = (n) => (R != null ? Math.min(n, R) : n);
  const zeilen = [], offen = [];
  for (const z of (posten || [])) {
    const d = Math.round(Number(z.differenz_jahr) || 0);
    if (!d) continue;
    const art = d > 0 ? 'overrent' : 'underrent';
    const jB = jahreBis(z.befristet_bis), jK = jahreBis(z.kuendigungsverzicht_bis);
    const belegt = [jB, jK].filter((x) => x != null);
    let jahre = null, quelle = null;
    if (belegt.length) { jahre = Math.max(...belegt); quelle = jB != null && jahre === jB ? 'befristung' : 'kuendigungsverzicht'; }
    else if (art === 'underrent' && Number(z.abw_jahre) > 0) { jahre = Number(z.abw_jahre); quelle = 'eingabe'; }
    let pfad = null;
    /* v3140 · N114 · letzte Erhoehung, ihr Betrag und die Vertragsart der Wohnung (Wartefrist,
       Kappungs-Anrechnung, Staffel/Index) - lib/kappung.js */
    const _aus558 = (art === 'underrent' && z.nutzung !== 'gewerbe') ? ausschluss558(z.mv_art) : null;
    if (jahre == null && art === 'underrent' && z.nutzung !== 'gewerbe' && opts.kappung && Number(z.ist_jahr) > 0 && !_aus558) {
      pfad = erhoehungspfad558(Number(z.ist_jahr), Number(z.ist_jahr) - d, lzsPct, opts.kappung.pct, R,
        { stichtag: st, letzte: z.letzte_erhoehung || null, letzteBetragMonat: z.letzte_erhoehung_betrag || null, mvArt: z.mv_art || null,
          vorsichtig36: true });   /* v3150 · ohne Erhoehungshistorie: vorsichtige Annahme 36 Monate + Sensitivitaet */
      if (pfad) { jahre = pfad.jahre; quelle = 'bgb558'; }
    }
    const zeile = { nr: z.nr || null, art, differenz_jahr: d, jahre: jahre != null ? deckel(jahre) : null, jahre_quelle: quelle,
                    gedeckelt_auf_rnd: jahre != null && R != null && jahre > R };
    if (z.nutzung) zeile.nutzung = z.nutzung;   /* v2800 · Wohnung oder Gewerbeeinheit (WGH) */
    if (pfad) {
      zeile.barwert_eur = pfad.barwert_eur; zeile.angesetzt = true;
      zeile.pfad558 = { schritte: pfad.schritte, kappung_pct: pfad.kappung_pct, kappung_text: opts.kappung.text,
                        kappung_pruefen: !!opts.kappung.pruefen, annahmen: pfad.annahmen,
                        /* v3140 · N114 */
                        wartefrist_geprueft: !!pfad.wartefrist_geprueft, letzte_erhoehung: pfad.letzte_erhoehung || null,
                        erste_anhebung: pfad.erste_anhebung || null, kappung_angerechnet_eur: pfad.kappung_angerechnet_eur ?? null,
                        kappung_basis_unbekannt: !!pfad.kappung_basis_unbekannt, hinweis: pfad.hinweis || null,
                        vorsichtig36: !!pfad.vorsichtig36, sensitiv: pfad.sensitiv || null };   /* v3150 */
    } else if (jahre != null && jahre > 0) {
      zeile.barwert_eur = barwertAbweichung(d, lzsPct, zeile.jahre);
      zeile.angesetzt = true;
    } else if (jahre === 0) {
      zeile.barwert_eur = 0; zeile.angesetzt = true; zeile.abgelaufen = true;
    } else {
      zeile.angesetzt = false;
      zeile.grund = art === 'overrent'
        ? (Number(z.abw_jahre) > 0 ? 'Mehrertrag nur mit belegter Vertragslaufzeit (Befristung oder Kündigungsverzicht)' : 'keine Vertragslaufzeit angegeben')
        : (_aus558 ? _aus558 + ' - Dauer der Abweichung eintragen' : 'keine Restlaufzeit angegeben');   /* v3140 */
      offen.push(zeile);
    }
    zeilen.push(zeile);
  }
  const angesetzt = zeilen.filter((z) => z.angesetzt).reduce((a, z) => a + (z.barwert_eur || 0), 0);
  const dOffen = offen.reduce((a, z) => a + z.differenz_jahr, 0);
  const szenarien = offen.length ? BOG_SZENARIEN_JAHRE.map((n) => ({ jahre: n,
    barwert_eur: offen.reduce((a, z) => a + (barwertAbweichung(z.differenz_jahr, lzsPct, deckel(n)) || 0), 0) })) : null;
  /* v2790 · Punkt 2: die Differenz ist die REINERTRAGSdifferenz wie im Muster EW-RL Anl. 3 Bsp. 1
     (lib/immowertv.js reinertragsDifferenzen): Bewirtschaftungskosten in beiden Ansaetzen die des
     marktueblichen - damit gleich der Differenz der Mieten. Keine Kuerzung um mietabhaengige
     Kostenanteile, die das Muster nicht vornimmt. */
  return { zeilen, angesetzt_eur: Math.round(angesetzt), n_angesetzt: zeilen.filter((z) => z.angesetzt).length,
           offen_differenz_jahr: dOffen, n_offen: offen.length, szenarien, lzs_pct: lzsPct,
           basis: 'reinertragsdifferenz', basis_text: BOG_BASIS_TEXT,
           szenario_hinweis: 'Szenario, keine gesetzliche Annahme' };
}

/* ══ v2770 · E2 AUCH FUER GEWERBE, JE MIETVERHAELTNIS ════════════════════════
   Uebernommen aus dem Verkehrswert-Modul V4.2.6 (Ertragswert je Mieteinheit): dort
   wird die Abweichung der Vertragsmiete jeder Gewerbeeinheit von der marktueblichen
   Miete als boG ueber die Restlaufzeit kapitalisiert (§ 8 Abs. 3 Nr. 1 ImmoWertV,
   EW-RL Nr. 11.1). Hier stand fuer Gewerbe NICHTS: der Rohertrag nahm die
   marktuebliche Gewerbemiete, die Ist-Miete (gewerbe_ist_jahr) kam im Kern an und
   wurde nie gelesen - eine Ladenmiete 30 % ueber Markt mit 8 Jahren Festlaufzeit
   blieb unsichtbar. Dieselben Regeln wie bei den Wohnungen (mietabweichungBog):
   Overrent nur mit belegter Laufzeit, ohne Laufzeit nur Szenarien.
   v2790 · Punkt 1 (Marcel 22.10.2026): das Band ±20 % (E1) gilt AUCH fuer Gewerbe - Anker ist
   die marktuebliche Miete der Einheit. Ist im Band -> die Ist-Miete ist der Ansatz (kein boG),
   ausserhalb -> marktuebliche Miete + Abweichung als boG. Nur die Einheiten AUSSERHALB des
   Bandes werden hier Posten. Bis v2789 wurde jede Abweichung (auch 1 %) als boG gefuehrt. */
export function gewerbeNachBand(gew) {
  const zeilen = [];
  for (const x of ((gew && Array.isArray(gew.einheiten)) ? gew.einheiten : [])) {
    const m = Number(x && x.markt_jahr), i = Number(x && x.ist_jahr);
    if (!(m > 0) || !(i > 0)) continue;
    const band = { unten_qm: Math.round(m * (1 - MIETBAND.pct / 100) * 100) / 100, oben_qm: Math.round(m * BAND_OBEN * 100) / 100, anker_qm: m };   /* auf Cent, sonst kippt die Kante (6.528 x 1,2) */
    const r = mieteNachBand(i, band, m);   /* dieselbe Regel wie je Wohnung, hier auf die Jahresmiete */
    zeilen.push({ nr: x.nr || null, ist_jahr: Math.round(i), markt_jahr: Math.round(m), herkunft: herkunftNachBand(r),
      ansatz_jahr: Math.round(r.fuehrt ? i : m), abw_pct: Math.round((i - m) / m * 1000) / 10,
      befristet_bis: x.mv_befristet_bis || null, kuendigungsverzicht_bis: x.mv_kuendigungsverzicht_bis || null,
      abw_jahre: Number(x.mv_abw_jahre) > 0 ? Number(x.mv_abw_jahre) : null });
  }
  /* Rohertrag Gewerbe: marktuebliche Summe (inkl. leerer Einheiten) + fuer jede Einheit im Band
     ihre Abweichung - d. h. im Band die Ist-Miete, ausserhalb die marktuebliche. */
  const korrektur = zeilen.filter((z) => z.herkunft === 'ist_im_band').reduce((a, z) => a + (z.ist_jahr - z.markt_jahr), 0);
  const marktSumme = Number(gew && gew.markt_jahr) > 0 ? Math.round(Number(gew.markt_jahr)) : null;
  return { zeilen, band_pct: MIETBAND.pct, band_art: MIETBAND.art,
    n_im_band: zeilen.filter((z) => z.herkunft === 'ist_im_band').length,
    n_ausserhalb: zeilen.filter((z) => z.herkunft !== 'ist_im_band').length,
    ansatz_jahr: marktSumme != null ? marktSumme + korrektur : null };
}
export function gewerbeMietPosten(gew) {
  return gewerbeNachBand(gew).zeilen.filter((z) => z.herkunft !== 'ist_im_band')
    .map((z) => ({ nr: z.nr, differenz_jahr: z.ist_jahr - z.markt_jahr,
      befristet_bis: z.befristet_bis, kuendigungsverzicht_bis: z.kuendigungsverzicht_bis, abw_jahre: z.abw_jahre }));
}

/* v2790 · Satz zum Band je Gewerbeeinheit (Punkt 1) */
export function gewerbeBandText(b) {
  if (!b || !b.zeilen || !b.zeilen.length) return ' Gewerbemiete = eingegebene marktübliche Miete.';
  const im = b.zeilen.filter((z) => z.herkunft === 'ist_im_band'), au = b.zeilen.filter((z) => z.herkunft !== 'ist_im_band');
  const s = ' Gewerbemiete je Einheit gegen das Band ±' + b.band_pct + ' % um die marktübliche Miete geprüft (DealPilot-Analyseparameter, keine gesetzliche Grenze):'
    + (im.length ? ' im Band, Ist-Miete angesetzt: ' + im.map((z) => (z.nr || 'Einheit') + ' (' + (z.abw_pct > 0 ? '+' : '') + String(z.abw_pct).replace('.', ',') + ' %)').join(', ') + ';' : '')
    + (au.length ? ' außerhalb, marktübliche Miete angesetzt, Abweichung als besonderes objektspezifisches Merkmal: ' + au.map((z) => (z.nr || 'Einheit') + ' (' + (z.abw_pct > 0 ? '+' : '') + String(z.abw_pct).replace('.', ',') + ' %)').join(', ') + ';' : '')
    ;
  return s.replace(/;$/, '.');
}
/* v2790 · Punkt 6 · Nachfrage nach der Nutzungsart */
export function gewerbeNutzungNachfrage(gew) {
  const qm = gew && Number(gew.ohne_nutzung_qm) > 0 ? Math.round(Number(gew.ohne_nutzung_qm)) : null;
  const nr = gew && Array.isArray(gew.ohne_nutzung_nr) && gew.ohne_nutzung_nr.length ? gew.ohne_nutzung_nr : null;
  return 'Für ' + (qm ? qm + ' m² Gewerbefläche' : 'die Gewerbefläche') + (nr ? ' (' + nr.join(', ') + ')' : '')
    + ' fehlt die Nutzungsart. Ohne sie gibt es keinen Instandhaltungsansatz nach Anlage 3 ImmoWertV (Büro/Praxen/Geschäfte 100 %, '
    + 'SB-Verbrauchermärkte 50 %, Lager/Logistik/Produktion 30 % der Wohn-Instandhaltung je m²); ohne Instandhaltung wäre der Ertragswert zu hoch, '
    /* v2800 · der Ort im Formular, wie er dort heisst (mfh-einheiten.js: Knopf „Einheiten erfassen",
       Schritt „Einheiten", Knopf „Details", Block „Gewerbe" - erscheint bei Art „Gewerbe" -, Feld „Nutzungsart") */
    + 'deshalb wird er nicht ausgewiesen. So tragen Sie sie nach: Reiter Objekt › „Einheiten erfassen“ › Schritt „Einheiten“ › bei der Gewerbeeinheit „Details“ › '
    + 'im Block „Gewerbe“ das Feld „Nutzungsart“: Büro/Praxis/Laden, SB-Markt oder Lager/Logistik.';
}
/* v2790 · Punkt 5 · Liegenschaftszins bei gemischter Nutzung: der Satz des Ausschusses fuer
   Wohn- und Geschaeftshaeuser (Zweig wgh/ggg, lib/zweigwahl.js waehlt ihn bei Mischnutzung
   zuerst). Ein gewogener Satz aus Wohn- und Gewerbezins wird NICHT gerechnet; fuehrt der
   Ausschuss keinen WGH-Satz, steht der angesetzte Zweig da und der Hinweis, dass eine
   Gewichtung nur ein Hilfsweg waere. */
export function lzsMischText(zweig, ausRegister) {
  const z = String(zweig || '');
  if (ausRegister && /^(wgh|ggg)/.test(z)) return ' Liegenschaftszinssatz: der Satz des Gutachterausschusses für Wohn- und Geschäftshäuser (kein gewogener Zins aus Wohnen und Gewerbe).';
  return ' Der Gutachterausschuss führt hier keinen eigenen Liegenschaftszinssatz für Wohn- und Geschäftshäuser'
    + (ausRegister && z ? '; angesetzt ist sein Satz für ' + (/^mfh|dreifh/.test(z) ? 'Mehrfamilienhäuser' : z) : '; angesetzt ist der Satz der Kaskade')
    + '. Ein aus Wohn- und Gewerbezins gewogener Satz wäre nur ein Hilfsweg und ist nicht gerechnet; der Zins ist für die gemischte Nutzung zu prüfen.';
}

/* v2595 · Differenz Marktpreisindikation − Ertragswert, bezogen auf den Ertragswert.
   Auch PotenzialService nutzt sie (eine Rechnung, zwei Ausgaben). */
export function differenzZumErtragswert(mpi, ew) {
  const m = Number(mpi), e = Number(ew);
  if (mpi == null || ew == null || !Number.isFinite(m) || !Number.isFinite(e) || e === 0 || m <= 0) return null;
  const abs = Math.round(m - e);
  return { mpi_eur: Math.round(m), ertragswert_eur: Math.round(e), absolut_eur: abs,
           relativ_pct: Math.round(abs / e * 10000) / 100, bezug: 'ertragswert',
           formel: 'Marktpreisindikation − Ertragswert; in % des Ertragswerts' };
}

export const CrossCheckService = {
  // ref: Objektdaten; landValue: BORIS ({available, value_sqm}); rent: GeoMap-Mietstats;
  // valuation: Ergebnis des Vergleichswertverfahrens (fuer die Gegenueberstellung)
  compute(ref, landValue, rent, valuation, params) {   /* WKERN-3: params optional */
    /* v1047-WTDZ-1 · `p` stand bis hierher erst weit unten (Z. 174), wurde
     * aber schon in der NHK-Rechnung (Z. 103) gelesen. Temporale Todeszone.
     * Sie hat nie gefeuert, weil der Block hinter !istWohnung lag und alle
     * Berichte Eigentumswohnungen waren. Bei einem Einfamilienhaus waere
     * sie sofort abgestuerzt — der Sachwert fuer Haeuser war latent kaputt,
     * seit `params` eingefuehrt wurde. Deklaration gehoert an den Anfang. */
    const p = params || {};
    /* v3005 · W7 / v3010: Stichtag aus den Parametern, sonst aus dem Objekt (ReportOrchestrator setzt beide) */
    const _wst = wertermittlungsstichtagAus((p && p.wertermittlungsstichtag) ? p : ref);
    const out = {
      available: false,
      sachwert: { available: false },
      ertragswert: { available: false },
      comparison: null,
      assumptions: {
        /* WSACH-2 · Die Fussnote nannte hart "Liegenschaftszins 3 %", auch wenn
         * tatsaechlich 4 % gerechnet wurden. Eine Annahme, die etwas anderes
         * behauptet als die Rechnung, ist schlimmer als keine. */
        nhk_efh_bgf_eur: NHK_EFH_BGF, baupreisindex_2010_heute: BPI(_wst.datum),
        bgf_faktor: BGF_FAKTOR, gnd_jahre: GND_JAHRE, sachwertfaktor: SACHWERTFAKTOR,
        liegenschaftszins_pct_effektiv: (params && params.lzs_pct != null)
          ? Number(params.lzs_pct) : LIEGENSCHAFTSZINS * 100,
        liegenschaftszins_stufe: (params && params.lzs_stufe) || null,
        /* v1816 · Welcher Zweig des Ausschusses — die Angabe trennt einen
           amtlichen Wert von einem gemittelten. */
        liegenschaftszins_zweig: (params && params.lzs_zweig) || null,
        liegenschaftszins_berichtsjahr: (params && params.lzs_berichtsjahr) || null,
        liegenschaftszins_aus_register: !!(params && params.lzs_aus_register),
        bwk_quote: BWK_QUOTE, liegenschaftszins: LIEGENSCHAFTSZINS,
      },
      notes: ['Vereinfachtes Sachwert-/Ertragswertverfahren nach ImmoWertV-Logik als Plausibilitäts-Quercheck. Indikativ, kein Gutachten n. § 194 BauGB.'],
    };

    /* ── v1816 · DIE RUECKFRAGE WIRD EIN SATZ IM BERICHT ──────────────────
     *
     * Der Gutachterausschuss fuehrt fuer diesen Ort einen amtlichen
     * Liegenschaftszinssatz, aber es fehlt eine Angabe zum Staffeln.
     * Gerechnet wurde deshalb mit dem Rueckfall.
     *
     *   > Ein Auffangwert ohne Begruendung sieht aus wie das Beste, was
     *   > es gibt. Er ist das Schlechteste, was es gibt.
     *
     * Der Satz nennt, WAS fehlt und WAS der Ausschuss anbietet — damit der
     * Nutzer es nachtragen und den amtlichen Wert bekommen kann. */
    try {
      const _rf = params && params.lzs_rueckfrage;
      if (_rf && _rf.hinweis) {
        const _was = {
          lage: 'die Lage', stadtteil: 'der Stadtteil',
          restnutzungsdauer: 'die Restnutzungsdauer', baujahr: 'das Baujahr',
          objektart: 'die Objektart',
          /* v2396 · Rueckfragen statt Zufall bei gleich passenden Zweigen (Dresden) */
          haustyp: 'die Hausart (Reihenend- oder Reihenmittelhaus)',
          bauweise: 'die Bauweise (offen oder geschlossen)',
          /* v3945 · Staffel nach Wohnungen im Gebaeude (Offenbach) */
          einheiten: 'die Zahl der Wohneinheiten im Gebäude', wohnungen_geb: 'die Zahl der Wohnungen im Gebäude (Reiter Objekt)',
        }[_rf.fehlt || _rf.grund] || 'eine Angabe';
        const _auswahl = (Array.isArray(_rf.auswahl) && _rf.auswahl.length)
          /* v5790 · Kundentext: „sehr_gut" stand als Schlüssel im Bericht (Frankfurt, Testreihe B 03.12.2026) */
          ? ' Der Ausschuss führt: ' + _rf.auswahl.slice(0, 12).map((x) => String(x).replace(/_/g, ' ')).join(', ') + '.' : '';
        /* v2381 · Der Rueckfall heisst so und traegt seine Herkunft - nie „Stufe A" ohne Zusatz. */
        const _rfArt = (params && params.lzs_stufe === 'D')
          ? 'dem gesetzlichen Auffangwert nach § 256 BewG (Stufe D, kein Wert des Gutachterausschusses)'
          /* v2401 · N tritt mit offener Rueckfrage nie auf (WertParameterService) - falls doch, beim Namen */
          : (params && params.lzs_stufe === 'N')
          ? 'einem Wert ' + nEtikett(params, 'aus der DealPilot-Formel abgeleitet', 'als DealPilot-Landesmittel') + ' (Stufe N, nicht amtlich)'
          : 'einem Rückfallwert' + ((params && params.lzs_quelle) ? ' (' + String(params.lzs_quelle).split(',')[0] + ')' : '')
            + ' — nicht dem objektgenau zugeordneten amtlichen Satz';
        /* v5890 · Testreihe B Rest 03.12.2026: liegt die RND außerhalb aller Bänder (zweigwahl.js rnd_ausserhalb), FEHLT
           keine Angabe. Der Satz sagte „konnte aber nicht zugeordnet werden: eine Angabe fehlt" und gleich danach „Die
           Restnutzungsdauer von 12 Jahren liegt außerhalb der Bänder" (Leipzig, MFH Bj 1905, Bericht 688). */
        out.notes.push((_rf.grund === 'ausserhalb_geltung' || _rf.grund === 'rnd_ausserhalb')
          ? ('Kein amtlicher Liegenschaftszinssatz für dieses Objekt: ' + _rf.hinweis
            + ' Gerechnet wurde deshalb mit ' + _rfArt + '.')
          : ('Für diesen Ort liegt ein amtlicher Liegenschaftszinssatz '
          + 'des Gutachterausschusses vor, konnte aber nicht zugeordnet werden: '
          + _was + ' fehlt.' + _auswahl + ' ' + _rf.hinweis
          + ' Gerechnet wurde deshalb mit ' + _rfArt + '.'));
        out.liegenschaftszins_rueckfrage = _rf;
      }
    } catch (e) { /* ein Hinweis darf den Bericht nie kippen */ }

    /* ═══ v2241 · UNBEBAUTES GRUNDSTUECK ═══════════════════════════════════
       Bis hier hatte es keinen Weg: die App kannte die Objektart nicht, und
       der Bericht meldete „Objekttyp nicht angegeben". Ohne Gebaeude gibt
       es keinen Gebaeudesachwert, keinen Gebaeudeertrag und keine
       Gebaeude-Vergleichspreise. Der Wert ist der Bodenwert (§ 40 ImmoWertV,
       Abs. 2: auf Grundlage geeigneter Bodenrichtwerte) — aus dem
       Bodenwert-Kern, mit seinem Rechenweg und seiner Herkunft. */
    if (istGrundstueck(ref.property_type)) {
      const _bwG = p.bodenwert || null;
      const _gruendeG = 'Unbebautes Grundstück — kein Gebäude, für das ';
      out.sachwert = { available: false, grund: _gruendeG + 'Herstellungskosten (NHK, § 36 ImmoWertV) anzusetzen wären.' };
      out.ertragswert = { available: false, grund: _gruendeG + 'ein Gebäudereinertrag kapitalisiert werden könnte (§ 27 ImmoWertV).' };
      out.bodenwert_verfahren = (_bwG && _bwG.vollstaendig && _bwG.wert != null)
        ? { available: true, value_eur: _bwG.wert, verfahren: 'Bodenwert nach § 40 Abs. 2 ImmoWertV (Bodenrichtwert)',
            staffel: Array.isArray(_bwG.schritte) ? _bwG.schritte : [], quelle: _bwG.quelle || null,
            hinweise: Array.isArray(_bwG.hinweise) ? _bwG.hinweise : [] }
        : { available: false,
            grund: (_bwG && Array.isArray(_bwG.hinweise) && _bwG.hinweise.length)
              ? _bwG.hinweise.join(' ') : 'Grundstücksfläche oder Bodenrichtwert fehlt.' };
      out.verfahrenswahl = { verfahren: 'bodenwert',
        grund: 'Unbebautes Grundstück: maßgeblich ist der Bodenwert (§ 40 ImmoWertV). Vergleichs-, '
          + 'Ertrags- und Sachwertverfahren für Gebäude entfallen.' };
      out.notes.push('Führendes Verfahren: Bodenwert. ' + out.verfahrenswahl.grund);
      if (!out.bodenwert_verfahren.available) out.notes.push('Bodenwert nicht ausgewiesen: ' + out.bodenwert_verfahren.grund);
      out.comparison = out.bodenwert_verfahren.available
        ? { vergleichswert_eur: null, basis: 'bodenwert', bezeichnung: 'Bodenwert',
            bodenwert_eur: out.bodenwert_verfahren.value_eur, sachwert_eur: null, ertragswert_eur: null,
            min_eur: out.bodenwert_verfahren.value_eur, max_eur: out.bodenwert_verfahren.value_eur, spread_pct: null }
        : null;
      out.available = !!out.bodenwert_verfahren.available;
      out.quellen_nachweis = [];
      return out;
    }

    /* v955-etw: Die Objektart kam in dieser Datei bisher NICHT vor (grep = 0).
     * Gerechnet wurde alles als EFH — auch jede Eigentumswohnung. */
    const _pt = String(ref.property_type || '').toLowerCase().trim();
    const istWohnung = /etw|wohnung|whg|apartment|appartement/.test(_pt);
    const istHaus = /efh|dhh|\brh\b|reihen|zfh|mfh|haus|villa/.test(_pt);
    const wfl = _num(ref.living_area);
    const buildYear = _num(ref.build_year);
    const plot = _num(ref.plot_area);
    const brw = landValue && landValue.available ? _num(landValue.value_sqm) : null;
    const bodenwert = plot && brw ? Math.round(plot * brw) : null;
    const nowYear = _wst.datum.getFullYear();   /* v3010 · Stichtagsjahr statt Kalenderjahr (Alter, BWK, VPI) */

    // ---- Restnutzungsdauer (vereinfacht modifiziert) ----
    // Basis: GND - Alter. Modernisierung verlängert (teilmodernisiert +10 J., kern-/umfassend +20 J.),
    // gedeckelt auf GND-10; Minimum RND_MIN.
    let rnd = null;
    if (buildYear) {
      const alter = Math.max(0, nowYear - buildYear);
      rnd = GND_JAHRE - alter;
      const mod = String(ref.modernization || '').toLowerCase();
      const modYear = _num(ref.modernization_year);
      let bonus = 0;
      if (mod.includes('kern') || mod.includes('umfassend')) bonus = 20;
      else if (mod.includes('teil') || (modYear && nowYear - modYear <= 35)) bonus = 10;
      rnd = Math.min(GND_JAHRE - 10, Math.max(rnd + bonus, RND_MIN));
    }

    // ================= SACHWERT =================
    /* v955-etw
     * ────────────────────────────────────────────────────────────────────────
     * Bei einer Eigentumswohnung wird der Sachwert NICHT gerechnet, sondern
     * weggelassen. Die Konstanten oben sagen selbst, wofuer sie gelten:
     *     NHK_EFH_BGF = 835     "EFH Standardstufe 3"
     *     BGF_FAKTOR  = 1.35    "EFH-Faustwert"
     * Eine ETW hat keinen eigenen Dachstuhl und kein eigenes Fundament; ihr
     * Anteil an Treppenhaus und Keller steckt anders in der Flaeche. Mit der
     * EFH-Tabelle kaeme eine Zahl heraus, die aussieht wie eine zweite Meinung
     * und doch nur dieselbe Flaeche mit der falschen Tabelle ist.
     *
     * Ein falsch gerechneter Quercheck ist schlechter als keiner: er beruhigt.
     * Der Ertragswert bleibt — der rechnet aus Rohertrag und Liegenschaftszins
     * und gilt fuer eine ETW genauso.
     */
    /* WSACH-1 · Ohne Objekttyp wurde der Sachwert mit der EFH-Tabelle gerechnet
     * — im Test kam fuer eine Eigentumswohnung ein Sachwert von 100.000 EUR und
     * ein Verfahrens-Spread von 192 % heraus. Ein falsch gerechneter Quercheck
     * ist schlechter als keiner, das steht schon im Kommentar unten. */
    let _nhkFertig = false;
    /* v2390 · Warum der NHK-Kern nichts lieferte (Gebaeudetyp, Standardstufe,
       Kennwert) - der vereinfachte Pauschalweg unten muss es sagen koennen. */
    let _nhkGrundFehlt = null;
    /* WNHK-5 · Sobald die NHK-Tabelle steht, rechnet der richtige Sachwert.
     * Bis dahin bleibt der bisherige vereinfachte Weg fuer Haeuser. */
    /* v1047-WSWE-1 · Wohnungen zugelassen, sobald eine BGF vorliegt.
     * Ohne BGF bleibt es gesperrt: die Naeherung aus der Wohnflaeche ist
     * bei einem Mehrfamilienhaus unbrauchbar (Treppenhaus, Keller,
     * Gemeinschaftsflaechen), und ein zu genau aussehender falscher Wert
     * ist schlimmer als keiner. */
    /* v1056-WRND-2 · Anlage 2, wenn Punkte vorliegen — sonst die
     * bisherige Schaetzung. Dieselbe Quelle wie beim Ertragswert. */
    /* v1083-WRND-1 · EIN STILLER RUECKFALL IST SCHLIMMER ALS EIN FEHLER.
     *
     * Bleibt der Modernisierungsgrad leer, faellt die Restnutzungsdauer auf
     * die Schaetzung GND minus Alter zurueck — und der Bericht zeigte diese
     * Zahl bisher OHNE Hinweis, als waere sie nach Anlage 2 ermittelt.
     *
     * Wirkung an der Loehner Strasse: 18 statt 24 Jahre, Restwertfaktor
     * 0,225 statt 0,30, rund 57.500 EUR weniger Gebaeudesachwert. Unbemerkt.
     *
     * Das verletzt zwei eigene Grundsaetze: kein Verfahren rechnet halb, und
     * jede Zahl traegt ihre Herkunft. Gerechnet wird weiter genau wie vorher
     * — der Rueckfall meldet sich jetzt nur. */
    const _rndHerkunft = { quelle: null, grund: null, rnd_jahre: null,
                           gnd_jahre: GND_JAHRE, hinweis: null };
    const _rndMerke = (quelle, grund, wert, hinweis) => {
      _rndHerkunft.quelle = quelle; _rndHerkunft.grund = grund;
      _rndHerkunft.rnd_jahre = wert; _rndHerkunft.hinweis = hinweis;
      return wert;
    };
    const _SCHAETZUNG = 'Restnutzungsdauer geschätzt (Gesamtnutzungsdauer '
      + 'minus Alter) — Anlage 2 ImmoWertV wurde nicht angewandt.';
    /* === v1338 - DIE GESAMTNUTZUNGSDAUER IST EIN MODELLPARAMETER ======
       Sie stand hier als Konstante (`GND_JAHRE = 80`) und war damit fuer
       jeden Ausschuss dieselbe. Das Register fuehrt sie aber je Modell:
       38 Saetze mit 70, 4 mit 80, 5 mit 60, 73 ausdruecklich ohne Zahl.

       Paragraf 21 Abs. 3 ImmoWertV: der Sachwertfaktor darf nur mit dem
       Modell verwendet werden, aus dem er abgeleitet wurde. Eine
       Restnutzungsdauer aus dem 80er-Rahmen in ein 70er-Modell zu stecken
       ist nicht modellkonform - der Faktor passt dann auf eine Rechnung,
       die es beim Ausschuss nie gab.

       Deshalb bekommt die Ableitung die GND jetzt mit. Sie leitet die
       Restnutzungsdauer im RICHTIGEN Rahmen NEU ab (Anlage 2, aus Baujahr
       und Modernisierungspunkten) - sie rechnet keine fertige Zahl um.
       Das ist der Unterschied, auf den es ankommt: eine Neuableitung ist
       eindeutig, eine Umrechnung waere eine Methodenwahl (34/80 auf 70
       ergibt je nach Weg 30 oder 24 Jahre - 19.000 Euro Unterschied an
       einem Reihenhaus). Diese Wahl trifft die Software nicht. */
    /* ── v1816 · DIE ABLEITUNG LIEGT JETZT IN EINEM EIGENEN MODUL ────────
     *
     * Hier stand sie als Closure — von außen nicht erreichbar. Das wurde
     * zum Problem, als die amtlichen Liegenschaftszinssätze angeschlossen
     * wurden: die Gutachterausschüsse staffeln sie nach Restnutzungsdauer
     * (Dresden `efh_frei_rnd36_55`, Leipzig `etw_altbau_rnd20_34`), und
     * der Zinssatz wird im Bericht VOR dem Sachwert geholt.
     *
     * Der bequeme Weg wäre gewesen, sie dort noch einmal abzuleiten.
     *
     *   > Zwei Ableitungen derselben Zahl laufen auseinander. Nicht heute,
     *   > nicht absichtlich — aber sie laufen auseinander, und dann steht
     *   > in einem Gutachten an zwei Stellen eine andere
     *   > Restnutzungsdauer.
     *
     * CLAUDE.md: „Eine Restnutzungsdauer für alle Verfahren." Jetzt
     * buchstäblich eine.
     *
     * NACHGEMESSEN vor dem Umbau: 147 Fälle (7 Baujahre × 7
     * Modernisierungsgrade × 3 Modernisierungsarten), Modul gegen diese
     * Closure — 147 mal dieselbe Zahl, 0 Abweichungen. */
    const _rndEinheitlich = (gndArg) => {
      const e = rndEinheitlich(_wst.eigen ? { ...ref, wertermittlungsstichtag: _wst.iso } : ref,   /* v3010 */
        Number(gndArg) > 0 ? Number(gndArg) : GND_JAHRE);
      _rndHerkunft.gnd_jahre = e.gnd_jahre;
      _rndHerkunft.modernisierung = e.modernisierung || null;   /* v3660 · woher die Punkte kommen */
      /* Der Rückfall des Moduls rechnet dieselbe Schätzung; stimmt sie
         nicht mit der hier gebildeten überein, gilt die hier gebildete —
         sie ist die, mit der die übrigen Verfahren dieses Laufs rechnen. */
      const wert = (e.quelle === 'anlage2') ? e.rnd : rnd;
      return _rndMerke(e.quelle, e.grund, wert, e.hinweis);
    };
    /* v1338: Die GND, mit der der Sachwert rechnet. Vor dem ersten Lauf
       kennt niemand das Modell des Ausschusses - der Faktor wird erst
       geholt, wenn ein vorlaeufiger Sachwert dasteht. Der erste Lauf
       nimmt deshalb Anlage 1; findet der zweite Lauf ein Modell mit
       eigener GND, wird sie dort gesetzt und die Rechnung wiederholt. */
    let _gndSw = GND_JAHRE;
    let _gndModell = null;
    const _bgfWhg = Number((p && p.bgf_direkt) || ref.bgf || 0);

    const _nhkTypWhg = (u) => (u > 20 ? '4.3' : (u > 6 ? '4.2' : '4.1'));
    /* v2277 · Auch das MEHRFAMILIENHAUS bekommt seinen Typ aus der Zahl der
       Wohnungen (Anlage 4: 4.1 bis 6 WE, 4.2 bis 20, 4.3 darueber). Bis hier
       nur die Wohnung - beim MFH blieb nhk_typ leer, der Kern fand keinen
       Kennwert, und der Bericht fiel still auf den vereinfachten EFH-Weg
       (EFH-Kosten, Faktor 1,0, RND = GND - Alter). Gemessen an Bericht 216
       (Westerfeldstr. 140, 4 WE): Sachwert mit 21 Jahren, Ertragswert mit
       32,3 - zwei Restnutzungsdauern fuer ein Haus. Ohne Wohnungszahl kein
       Typ: geraten wird nicht. */
    const _istMfh = /mfh|mehrfamil/.test(_pt);
    /* v2383 · Nur beim MFH und nur mit den Angaben: Wohnflaeche je WE aus Wohnflaeche/Einheiten,
       Grundrissart aus dem Formular (einspaenner ... vierspaenner). Ohne Angabe Faktor 1,0. */
    const _mfhKorr = (_istMfh && Number(ref.units) > 0 && Number(wfl) > 0)
      ? { wohnflaeche_je_we: Math.round(Number(wfl) / Number(ref.units) * 10) / 10,
          grundriss: (p && p.grundriss) || ref.grundriss || null }
      : (_istMfh ? { grundriss: (p && p.grundriss) || ref.grundriss || null } : {});
    const _nhkTypAuto = () => ((istWohnung || (_istMfh && Number(ref.units) > 0))
      ? _nhkTypWhg(Number(ref.units || 0)) : null);
    /* v1099-WQL: der Weg zur Quelle, unabhaengig davon, ob ein Wert
       gefunden wird. Genau dann zaehlt er am meisten.

       v1614-WGRD · STAND BIS HIERHER EINE EBENE TIEFER - und damit
       INNERHALB des property_type-Deckels darunter. Fehlte der Objekttyp,
       wurde er nie berechnet; der Kunde verlor genau dann den Weg zur
       Quelle, wenn er die einzige Auskunft gewesen waere. Gemessen am
       26.09.2026 im Container an Starnberg ohne Objekttyp: kein Link.

       Er haengt deshalb jetzt an der Funktion, nicht am Rechenzweig. */
    let _swfQuelle = null;
    try {
      const _qa = (p && p.ags) || ref.ags || null;
      const _q = _qa ? quelleFuer(_qa) : null;
      if (_q) _swfQuelle = { quelle_link: { ..._q, satz: quellenSatz(_q, 'sachwertfaktor') } };
    } catch { _swfQuelle = null; }

    /* v2595 · derselbe Bodenwert wie im Ertragswert (v1198): liegt das gepruefte Ergebnis
       vor, gilt es - auch wenn es „kein Bodenwert" sagt (ETW ohne MEA); nur ohne geprueftes
       Ergebnis Grundstuecksflaeche × Bodenrichtwert. Bis v2594 bekam der Sachwert ohne
       `p.bodenwert` gar keinen Bodenwert und wies das Gebaeude als Sachwert aus. */
    const _bwSw = (p && p.bodenwert) || (bodenwert != null ? { vollstaendig: true, wert: bodenwert } : null);
    if (NHK_2010.geprueft && ref.property_type && (!istWohnung || _bgfWhg > 0)) {
      /* v3005 · W2 · REGIONALFAKTOR (§ 36 Abs. 3 ImmoWertV): „ein vom oertlich zustaendigen
         Gutachterausschuss festgelegter Modellparameter". Fuehrt der Registersatz des
         Sachwertfaktors einen (modellansaetze.regionalfaktor als ZAHL), gilt er - der Faktor
         passt nur auf eine Rechnung mit demselben Regionalfaktor (§ 10 Abs. 1). Die
         Nutzereingabe gilt nur, wenn sie ausdruecklich gesetzt ist. Bis v3004 nahm der Kern
         nur die Nutzereingabe, sonst 1,0 - Hamburg (1,75) rechnete den vorlaeufigen Sachwert
         ohne seinen Modellfaktor und multiplizierte ihn dann mit dem Hamburger SWF.
         Ein Regionalfaktor nur im Fliesstext wird NICHT geraten (Luecke bleibt Luecke).
         Erst nach dem Nachschlagen ist das Modell bekannt; weicht sein Regionalfaktor ab,
         laeuft der erste Lauf neu und der Faktor wird mit dem richtigen vorlaeufigen
         Sachwert erneut nachgeschlagen (Hamburg: Sachwertverhaeltnis haengt davon ab). */
      const _rfNutzer = Number(p && p.regionalfaktor) > 0 ? Number(p.regionalfaktor) : null;
      const _rfAusModell = (ma) => { const v = Number(ma && ma.regionalfaktor);
        return (ma && typeof ma.regionalfaktor === 'number' && Number.isFinite(v) && v > 0) ? v : null; };
      let _rfSw = _rfNutzer, _rfQuelle = _rfNutzer != null ? 'eigene_angabe' : 'ohne', _rfHinweis = null;
      const _ein1 = {   /* v1076-WLET-1 · weiter unten steht _sw = _sw2 */
        nhk_typ: (p && p.nhk_typ) || ref.nhk_typ
          || _nhkTypAuto(), keller_dg: (p && p.keller_dg) || ref.keller_dg,
        standardstufe: (p && p.standardstufe) || ref.standardstufe,
        bgf_direkt: (p && p.bgf_direkt) || ref.bgf, wohnflaeche_qm: wfl, objektart: ref.property_type,
        zweifamilienhaus: _istZfh(ref),   /* v1427b-ZFH */
        /* v2383 · Korrekturfaktoren NHK 2010 Anlage 4 fuer Mehrfamilienhaeuser (Wohnungsgroesse,
           Grundrissart) - der Kern konnte sie seit jeher, sie kamen nie an. */
        ..._mfhKorr,
        baupreisindex: BPI(_wst.datum), regionalfaktor: _rfNutzer,   /* v3005 · W2/W7 */
        /* v1056-WRND-1 · Bisher bekam der Sachwert die alte Schaetzung,
         * waehrend der Ertragswert seit v1052 nach Anlage 2 rechnet: 38
         * gegen 49,6 Jahre fuer dasselbe Gebaeude. Zwei Alterswerte fuer
         * ein Haus sind in keinem Verfahren zu rechtfertigen; der Sachwert
         * lag dadurch rund 50.000 EUR zu niedrig. Liegen
         * Modernisierungspunkte vor, gilt Anlage 2 fuer BEIDE. */
        gnd_jahre: _gndSw, rnd_jahre: _rndEinheitlich(_gndSw),
        /* v1337: der Hinweis steht NACH rnd_jahre - _rndEinheitlich()
           setzt ihn, und Objektliterale werten in Quelltextreihenfolge
           aus. Umgekehrt waere er null. */
        rnd_hinweis: _rndHerkunft.hinweis,
        /* v1338: besondere objektspezifische Grundstuecksmerkmale und die
           Flagge, ob die Restnutzungsdauer sachverstaendig verkuerzt wurde.
           Beide kommen aus dem Payload; ohne sie kann nhk2010.js den
           Doppelabzug nicht melden. */
        bom_eur: (p && p.bom_eur) != null ? p.bom_eur : (ref.bom_eur != null ? ref.bom_eur : null),
        bom_grund: (p && p.bom_grund) || ref.bom_grund || null,
        bom_positionen: (p && p.bom_positionen) || ref.bom_positionen || null,
        rnd_verkuerzt: !!((p && p.rnd_verkuerzt) || ref.rnd_verkuerzt),
        streuung: null,
        bes_bauteile: (p && p.bes_bauteile) || null, aussenanlagen: (p && p.aussenanlagen) || null,
        /* v1074-WAUS9-5 · Kette. */
        ausstattung: (p && p.ausstattung) || ref.ausstattung || null,
        bauteile_hk: (p && p.bauteile_hk) || ref.bauteile_hk || null,
        bauteile_detail: (p && p.bauteile_detail) || ref.bauteile_detail || null,
        /* v1072-WGAR-5 · Die Kette von A nach B — ohne diese vier Zeilen
         * waere der ganze Garagen- und Aussenanlagenblock wirkungslos. */
        aussenanlagen_pct: (p && p.aussenanlagen_pct) || ref.aussenanlagen_pct || null,
        garagen_bgf_qm: (p && p.garagen_bgf_qm) || ref.garagen_bgf_qm || null,
        garagen_stufe: (p && p.garagen_stufe) || ref.garagen_stufe || null,
        /* v3043 · eigene RND der Garage aus ihrem Alter (nhk2010.js) */
        garagen_baujahr: (p && p.garagen_baujahr) || ref.garagen_baujahr || null, baujahr_haus: ref.build_year || null, stichtag_jahr: _wst.datum.getFullYear(),
      };
      let _sw = nhkSachwert({ ..._ein1 }, _bwSw, (p && p.sachwertfaktor_param) || null);

      /* v1069-WSWF-2 · Der Sachwertfaktor haengt vom vorlaeufigen Sachwert
       * ab — er laesst sich nicht vorab aus einer Tabelle holen. Deshalb
       * zwei Laeufe: der erste liefert den vorlaeufigen Sachwert und die
       * Restnutzungsdauer, damit wird der Faktor nachgeschlagen, der zweite
       * rechnet mit ihm.
       *
       * Ein gepflegter Wert aus der Parametertabelle hat Vorrang: die
       * Tabelle ist kuratiert, die Matrix gilt fuer genau einen Kreis. */
      let _swfTab = null;
      let _aaAuto = null;   /* v5320e3 · Regelansatz Aussenanlagen aus dem Modell, wenn nichts eingetragen */
      /* v1144-SWFELD · Dieselbe Feldverwechslung wie in nhk2010.js:868.
       * Geprüft wurde `.sachwertfaktor`, geliefert wird `.wert` — die Weiche
       * stand deshalb IMMER auf Tabellenweg, auch wenn ein eigener Wert
       * gepflegt war. Folge: der Vorrang des kuratierten Werts (Kommentar
       * oben) hat nie gegriffen, und `sachwertfaktor_grund` meldete einen
       * Tabellen-Fehlschlag, obwohl gar nicht die Tabelle gefragt war. */
      const _swfEigen = Number(p && p.sachwertfaktor_param
        && (p.sachwertfaktor_param.wert != null
            ? p.sachwertfaktor_param.wert : p.sachwertfaktor_param.sachwertfaktor));
      if (!(_swfEigen > 0)
          && _sw && _sw.vorlaeufiger_sachwert_eur != null) {
        const _swfArgs = {   /* v3005 · W2: die Argumente einmal, fuer ein zweites Nachschlagen */
          ags: (p && p.ags) || ref.ags || null,
          sachwert_eur: _sw.vorlaeufiger_sachwert_eur,
          rnd_jahre: _sw.restnutzungsdauer_jahre,
          /* v3008b · fuer den Bodenwertanteil (Korrektur Hamburg u. a.), aus derselben Rechnung */
          bodenwert_eur: _sw.bodenwert_eur != null ? _sw.bodenwert_eur : null,
          /* v2396 · DIE HAUSART, NICHT „haus". mapPropertyType fasst EFH, ZFH,
             DHH und RH zu „haus" zusammen, und dafuer fuehrt ZWEIG_VORZUG
             keinen Eintrag: jedes App-Haus ausserhalb eines Ausschussmoduls
             bekam objektart_nicht_abgeleitet — gemessen am 19.10.2026 an Essen
             (Register 1,33), Muenchen und Dresden. Der Subtyp steht seit
             v2359 im reportInput und wurde nur fuer die Umrechnung gelesen. */
          objektart: ref.property_subtype || ref.property_type,
          /* v1073-WGAA-2 · Herford braucht zwei weitere Groessen: die
           * Lagequalitaet ueber den Bodenrichtwert und die
           * Bruttogrundflaeche. Minden-Luebbecke ignoriert beide — der
           * Aufloeser reicht durch, das Modul nimmt sich, was es kennt.
           * Ohne diese zwei Zeilen bliebe der Herforder Faktor fuer immer
           * bei 'brw_fehlt'. */
          brw_eur_qm: (p && p.bodenwert && p.bodenwert.quelle && p.bodenwert.quelle.brw_sqm)
            || (p && p.brw_sqm) || ref.brw_sqm || null,
          bgf_qm: (p && p.bgf_direkt) || ref.bgf || null,
          /* v1101-WSTD - die Standardstufe wird zwei Zeilen weiter unten an
             nhkSachwert uebergeben, kam aber HIER nie an. Wolfenbuettel
             korrigiert den Faktor nach ihr um bis zu 21 Prozent,
             Teltow-Flaeming fuehrt je Stufe eigene Bodenrichtwertbaender.
             Ohne diese Zeile rechnete das eine still ohne Korrektur, das
             andere gar nicht - und beides saehe im Bericht gleich aus. */
          standardstufe: (p && p.standardstufe) || ref.standardstufe || null,
          /* v1102-WORT - ueber den Ortsnamen findet Barnim seine Region.
             Trifft kein Name, meldet der Auswerter 'kategorie_ohne_wert'
             und der Bericht sagt, dass er die Lage nicht zuordnen kann -
             eine von vier Funktionen zu raten waere schlimmer als nichts. */
          ort: (p && p.gemeinde) || ref.gemeinde || null,
          ortsteil: (p && p.ortsteil) || ref.ortsteil || null,
          /* v1624 · Die Gemarkung entscheidet ueber die LAGEKLASSE, wo ein
             Ausschuss danach staffelt. Sie kommt aus derselben
             BORIS-Antwort wie der Bodenrichtwert (ReportOrchestrator
             hebt sie auf `ref`). Ohne sie meldet der Auswerter
             `lage_noetig` und sagt, welche Lagen es gibt - eine geratene
             waere teurer als gar kein Wert. */
          gemarkung: (p && p.gemarkung) || ref.gemarkung || null,
          gemarkungsnr: (p && p.gemarkungsnr) || ref.gemarkungsnr || null,
          /* v1103-WWFL - Havelland, Berliner Umland: Grundstuecks- mal
             Wohnflaeche. Ohne diese Zeile bliebe die halbe Tabelle leer. */
          wohnflaeche_qm: ref.living_area || null,
          grundstuecksflaeche_qm: ref.plot_area || null,
          /* v1105-WMOD - Cottbus trennt unsaniert (MODG 0-6) von
             teilsaniert/saniert (ab 7). */
          unterkellerung: (p && p.keller_dg) || ref.keller_dg || null,
          mod_punkte: (p && p.mod_punkte) != null ? p.mod_punkte
            : (ref.mod_punkte != null ? ref.mod_punkte : null),
          /* v3018 · DAS BAUJAHR KAM HIER NIE AN. Die Feldbruecke kennt 'baujahr'
             (gutachterausschuss.js), aber dieser Aufruf reichte es nicht durch: jeder
             nach Baujahrsgruppen gestaffelte Sachwertfaktor meldete 'achse_fehlt'
             (gemessen 28.10.2026 an Lahr 08317065: ohne Baujahr kein Wert, mit 1960
             -> 1,08 laut Tabelle S. 43; betroffen auch 16 aeltere Werte in swf-bb,
             swf-he, swf-nrw, swf-nw-2026-block3, swf-st). Das tatsaechliche Baujahr;
             ein modifiziertes fuehren die Modelle unter eigenem Feldnamen. */
          baujahr: buildYear || null,
        };
        _swfTab = mitRegisterStichtag(_wst.eigen ? _wst.iso : null, () => swfNachTabelle({ ..._swfArgs }));   /* v3010 */
        /* v3005 · W2 · Regionalfaktor aus dem Modell des Ausschusses (siehe oben).
           v3010 · auch wenn der Sachwertfaktor selbst gesperrt ist: § 36 Abs. 3 ImmoWertV - der
           Regionalfaktor passt die durchschnittlichen Herstellungskosten an den oertlichen Markt an,
           er ist Teil des vorlaeufigen Sachwerts, nicht nur des Faktors. Nur als ZAHL im Satz. */
        if (_swfTab && _swfTab.modellansaetze) {
          const _rfM = _rfAusModell(_swfTab.modellansaetze);
          if (_rfM != null && _rfNutzer != null && Math.abs(_rfM - _rfNutzer) > 1e-9) {
            _rfHinweis = 'Der eingetragene Regionalfaktor ' + String(_rfNutzer).replace('.', ',')
              + ' weicht vom Modell des Gutachterausschusses ab (' + String(_rfM).replace('.', ',')
              + '). Der Sachwertfaktor gilt nur im Modell, aus dem er abgeleitet wurde (§ 10 Abs. 1 ImmoWertV) — '
              + 'mit der eigenen Angabe ist das Ergebnis insoweit nicht modellkonform.';
          } else if (_rfM != null && _rfNutzer == null) {
            _rfSw = _rfM; _rfQuelle = 'modell_gutachterausschuss';
            if (_rfM !== 1) {
              const _sw1rf = nhkSachwert({ ..._ein1, regionalfaktor: _rfM }, _bwSw, null);
              if (_sw1rf && _sw1rf.vorlaeufiger_sachwert_eur != null) {
                const _tab2 = mitRegisterStichtag(_wst.eigen ? _wst.iso : null, () => swfNachTabelle({ ..._swfArgs,
                  sachwert_eur: _sw1rf.vorlaeufiger_sachwert_eur, rnd_jahre: _sw1rf.restnutzungsdauer_jahre }));
                _sw = _sw1rf;
                _swfTab = (_tab2 && _rfAusModell(_tab2.modellansaetze) === _rfM) ? _tab2
                  : { verfuegbar: false, grund: 'regionalfaktor_modell_abweichend',
                      hinweis: 'Mit dem Regionalfaktor des Modells (' + String(_rfM).replace('.', ',') + ') liefert der Ausschuss für dieses Objekt keinen Sachwertfaktor.' };
              } else { _rfSw = _rfNutzer; _rfQuelle = 'ohne'; }
            }
          }
        }
        /* === v5320e3 · AUSSENANLAGEN NACH MODELL AUTOMATISCH (Marcel 30.11.2026: „ja") ==========
           Nennt das Sachwertmodell des Ausschusses einen Regelansatz fuer die Aussenanlagen und hat der
           Nutzer weder Betrag noch Prozent eingetragen, gilt der Regelansatz. Der Sachwertfaktor ist aus
           Sachwerten MIT diesem Ansatz abgeleitet (§ 10 Abs. 1, § 21 Abs. 3 ImmoWertV); ohne ihn lag der
           Sachwert unter dem Modell. Wie beim Regionalfaktor: erster Lauf neu, Faktor neu nachschlagen,
           nur uebernehmen, wenn der Ausschuss damit weiter einen Faktor liefert. Nur eine Spanne ohne
           Regelfall setzt nichts an (kein Wert wird gewaehlt, den das Modell nicht nennt). */
        if (_swfTab && _swfTab.verfuegbar
            && !((p && (Number(p.aussenanlagen) > 0 || Number(p.aussenanlagen_pct) > 0)) || Number(ref.aussenanlagen_pct) > 0)) {
          const _amR = aussenanlagenModell(_swfTab, null);
          if (_amR && Number(_amR.regel_pct) > 0) {
            const _sw1aa = nhkSachwert({ ..._ein1, regionalfaktor: _rfSw != null ? _rfSw : _ein1.regionalfaktor,
              aussenanlagen_pct: Number(_amR.regel_pct), aussenanlagen_modell_auto: true }, _bwSw, null);
            if (_sw1aa && _sw1aa.vorlaeufiger_sachwert_eur != null) {
              const _tab3 = mitRegisterStichtag(_wst.eigen ? _wst.iso : null, () => swfNachTabelle({ ..._swfArgs,
                sachwert_eur: _sw1aa.vorlaeufiger_sachwert_eur, rnd_jahre: _sw1aa.restnutzungsdauer_jahre }));
              if (_tab3 && _tab3.verfuegbar) { _sw = _sw1aa; _swfTab = _tab3; _aaAuto = Number(_amR.regel_pct); }
            }
          }
        }
        if (_swfTab && _swfTab.verfuegbar) {
          /* v1338: Fuehrt das Modell des Ausschusses eine eigene
             Gesamtnutzungsdauer, gilt SIE - sonst passt der Faktor auf
             eine Rechnung, die es beim Ausschuss nie gab (Paragraf 21
             Abs. 3). `null` ist eine Antwort, keine Luecke: dann druckt
             der Bericht keine Zahl, und die eines Nachbarkreises darf
             nicht einspringen. */
          const _mg = Number(_swfTab.modell_gnd_jahre);
          if (_mg > 0 && _mg !== GND_JAHRE) { _gndSw = _mg; _gndModell = _mg; }
          const _sw2 = nhkSachwert({

            nhk_typ: (p && p.nhk_typ) || ref.nhk_typ
              || _nhkTypAuto(),
            keller_dg: (p && p.keller_dg) || ref.keller_dg,
            standardstufe: (p && p.standardstufe) || ref.standardstufe,
            bgf_direkt: (p && p.bgf_direkt) || ref.bgf, wohnflaeche_qm: wfl,
            objektart: ref.property_type, baupreisindex: BPI(_wst.datum),   /* v3005 · W7 */
            zweifamilienhaus: _istZfh(ref),   /* v1427b-ZFH · zweiter Lauf */
            /* v2720 · Bezug des Index im Modell des Ausschusses (nur fuer den Rechenweg). */
            baupreisindex_bezug: ((_swfTab.modellansaetze || {}).baupreisindex_bezug) || null,
            ..._mfhKorr,   /* v2383 · zweiter Lauf */
            regionalfaktor: _rfSw,   /* v3005 · W2 */
            gnd_jahre: _gndSw, rnd_jahre: _rndEinheitlich(_gndSw),
        /* v1337: der Hinweis steht NACH rnd_jahre - _rndEinheitlich()
           setzt ihn, und Objektliterale werten in Quelltextreihenfolge
           aus. Umgekehrt waere er null. */
        rnd_hinweis: _rndHerkunft.hinweis,
        /* v1338: besondere objektspezifische Grundstuecksmerkmale und die
           Flagge, ob die Restnutzungsdauer sachverstaendig verkuerzt wurde.
           Beide kommen aus dem Payload; ohne sie kann nhk2010.js den
           Doppelabzug nicht melden. */
        bom_eur: (p && p.bom_eur) != null ? p.bom_eur : (ref.bom_eur != null ? ref.bom_eur : null),
        bom_grund: (p && p.bom_grund) || ref.bom_grund || null,
        bom_positionen: (p && p.bom_positionen) || ref.bom_positionen || null,
        rnd_verkuerzt: !!((p && p.rnd_verkuerzt) || ref.rnd_verkuerzt),
        streuung: null,
            bes_bauteile: (p && p.bes_bauteile) || null,
            aussenanlagen: (p && p.aussenanlagen) || null,
            /* v1074-WFIX-1 · Der zweite Lauf (mit amtlichem Sachwertfaktor)
             * kannte die v1072er-Felder nicht. Mit Garage oder Aussenanlagen-
             * Prozent wich sein vorlaeufiger Sachwert vom ersten Lauf ab, und
             * die Uebernahme-Bedingung verwarf den amtlichen Faktor still. */
            aussenanlagen_pct: (p && p.aussenanlagen_pct) || ref.aussenanlagen_pct || _aaAuto || null,
            aussenanlagen_modell_auto: _aaAuto != null && !((p && p.aussenanlagen_pct) || ref.aussenanlagen_pct),   /* v5320e3 */
            garagen_bgf_qm: (p && p.garagen_bgf_qm) || ref.garagen_bgf_qm || null,
            garagen_stufe: (p && p.garagen_stufe) || ref.garagen_stufe || null,
            garagen_baujahr: (p && p.garagen_baujahr) || ref.garagen_baujahr || null, baujahr_haus: ref.build_year || null, stichtag_jahr: _wst.datum.getFullYear(),   /* v3043 */
            /* v1074-WAUS9-9 · Kette, zweiter Lauf. */
            ausstattung: (p && p.ausstattung) || ref.ausstattung || null,
            bauteile_hk: (p && p.bauteile_hk) || ref.bauteile_hk || null,
            bauteile_detail: (p && p.bauteile_detail) || ref.bauteile_detail || null,
          }, _bwSw, {
            sachwertfaktor: _swfTab.wert, stufe: _swfTab.stufe,
            quelle: _swfTab.quelle_text,
            /* v1338: die Streuung des Registersatzes - sie lag seit jeher
               in `satz.streuung` und war nur beim Liegenschaftszins
               durchgereicht. */
            streuung: _swfTab.streuung != null ? _swfTab.streuung : null,
          });
          /* Nur uebernehmen, wenn der zweite Lauf denselben vorlaeufigen
           * Sachwert liefert — sonst haette sich zwischen den Laeufen etwas
           * geaendert, und das waere ein Fehler, kein Ergebnis. */
          /* v1338: Die Gleichheitspruefung aus v1074 bleibt - sie faengt
             echte Abweichungen zwischen den Laeufen ab. Hat sich aber die
             Gesamtnutzungsdauer geaendert, IST der vorlaeufige Sachwert
             ein anderer, und zwar mit Absicht. Sonst haette die
             Sicherung ausgerechnet die modellkonforme Rechnung verworfen. */
          const _erwartetAbweichend = _gndModell != null;
          if (_sw2 && _sw2.wert != null
              && (_erwartetAbweichend
                  || _sw2.vorlaeufiger_sachwert_eur === _sw.vorlaeufiger_sachwert_eur)) {

            _sw = _sw2;
          } else {
            _swfTab = { verfuegbar: false, grund: 'zweiter_lauf_abweichend' };
          }
        }
      }

      if (_sw.wert != null) {
        out.sachwert = {
          /* v1083-WRND-2 · Die Herkunft der Restnutzungsdauer wandert mit
           * nach aussen. `quelle` ist 'anlage2' oder 'geschaetzt'; im zweiten
           * Fall steht in `hinweis`, warum — und der gehoert in den Bericht. */
          restnutzungsdauer_herkunft: _rndHerkunft,
          /* v1338: Womit gerechnet wurde und warum. Ohne diese drei
             Felder sieht niemand, ob die Zahl im Modell des Ausschusses
             steht oder aus Anlage 1 stammt. */
          /* v3005 · W2 · womit der Regionalfaktor gerechnet wurde und woher er stammt */
          regionalfaktor: _rfSw != null ? _rfSw : 1,
          regionalfaktor_quelle: _rfQuelle,
          regionalfaktor_hinweis: _rfHinweis
            || (_rfQuelle === 'modell_gutachterausschuss' && _rfSw !== 1
              ? 'Regionalfaktor ' + String(_rfSw).replace('.', ',') + ' aus dem Sachwertmodell des Gutachterausschusses (§ 36 Abs. 3 ImmoWertV) — derselbe Modellparameter, mit dem er seine Sachwertfaktoren ableitet (§ 10 Abs. 1).'
              : null),
          /* v3005 · W7 · Baupreisindex zum Wertermittlungsstichtag */
          baupreisindex: (function () { const x = baupreisindexAm(_wst.datum);
            return x ? { wert: x.wert, monat: x.monat, text: x.text, wertermittlungsstichtag: _wst.eigen ? _wst.iso : null,
                         stichtag_verworfen: _wst.verworfen }
                     : { wert: BPI_RUECKFALL, monat: null, text: 'Rückfallwert ' + String(BPI_RUECKFALL).replace('.', ','),
                         wertermittlungsstichtag: _wst.eigen ? _wst.iso : null, stichtag_verworfen: _wst.verworfen }; })(),
          gnd_jahre: _gndSw,
          gnd_quelle: _gndModell != null ? 'modell_gutachterausschuss' : 'anlage1_immowertv',
          gnd_hinweis: _gndModell != null
            ? ('Der Gutachterausschuss leitet seine Sachwertfaktoren mit einer '
               + 'Gesamtnutzungsdauer von ' + _gndModell + ' Jahren ab. Die Rechnung folgt '
               + 'diesem Modell, nicht Anlage 1 ImmoWertV (' + GND_JAHRE + ' Jahre) '
               + '\u2014 ein Faktor gilt nur f\u00fcr das Modell, aus dem er stammt (\u00a7 21 Abs. 3 ImmoWertV).')
            : ((_swfTab && _swfTab.modell_gnd_hinweis)
               || 'Gesamtnutzungsdauer nach Anlage 1 ImmoWertV. Der Gutachterausschuss '
                  + 'beziffert in seinem Modell keine eigene \u2014 der Wert eines anderen '
                  + 'Ausschusses wird nicht ersatzweise \u00fcbernommen.'),

          /* v1338: bOM und die Streuung wandern mit nach aussen. */
          bom_eur: _sw.bom_eur != null ? _sw.bom_eur : null,
          bom_grund: _sw.bom_grund || null,
          bom_positionen: _sw.bom_positionen || null,
          hinweise_sachwert: (function () {   /* v5300h2 · Aussenanlagen nach Modell */
            const _am = aussenanlagenModell(_swfTab, _sw);   /* auch in hinweise, notes und das PDF */
            if (_am && _am.satz) { if (!Array.isArray(_sw.hinweise)) _sw.hinweise = []; if (_sw.hinweise.indexOf(_am.satz) < 0) _sw.hinweise.push(_am.satz); }
            return (_sw.hinweise && _sw.hinweise.length) ? _sw.hinweise : null;
          })(),
          aussenanlagen_modell: aussenanlagenModell(_swfTab, _sw),
          available: true, value_eur: _sw.wert, staffel: _sw.staffel,
          marktangepasst: _sw.marktangepasst, sachwertfaktor: _sw.sachwertfaktor || null,
          /* v1069-WSWF-3 · Bleibt der Sachwert vorlaeufig, soll dastehen
           * WARUM. "ohne Sachwertfaktor" ist keine Begruendung, sondern eine
           * Feststellung — der Grund unterscheidet, ob der Ausschuss keinen
           * abgeleitet hat, ob das Objekt aus der Spanne faellt oder ob es
           * gar nicht sein Zustaendigkeitsbereich ist. */
          /* v1867 · Marcel: „default vielleicht 1,0 mit Hinweis ohne Marktanpassung".
           * Bleibt der Sachwert vorläufig, rechnet er faktisch mit 1,0 — das steht
           * jetzt als Zahl da, mit dem Grund, warum kein amtlicher Faktor greift
           * (§ 7 Abs. 2 ImmoWertV: ohne Faktor, wenn keine wesentliche
           * Marktabweichung zu erwarten ist — hier mangels Ableitung). */
          sachwertfaktor_standard: (!_sw.marktangepasst && !_sw.sachwertfaktor) ? 1.0 : null,
          sachwertfaktor_standard_grund: (!_sw.marktangepasst && !_sw.sachwertfaktor)
            ? ('Standardwert 1,0 — ohne Marktanpassung. '
               + ((_swfTab && !_swfTab.verfuegbar && _swfTab.hinweis) ? String(_swfTab.hinweis) + ' ' : '')
               + (/mehrfamilien|mfh|drei/i.test(String(ref.property_type || '')) || Number(ref.units) >= 3
                   ? 'Für Mehrfamilienhäuser ist der Ertragswert das Verfahren; der Sachwert dient nur der Plausibilität.'
                   : 'Der vorläufige Sachwert ist eine Herstellungskostenrechnung, kein Marktwert.'))
            : null,
          sachwertfaktor_grund: (_swfTab && !_swfTab.verfuegbar) ? _swfTab.grund : null,
          sachwertfaktor_hinweis: (_swfTab && !_swfTab.verfuegbar) ? (_swfTab.hinweis || null)
            : (_swfTab && _swfTab.verfuegbar ? _swfTab.hinweis : null),
          sachwertfaktor_stuetzstellen: (_swfTab && _swfTab.verfuegbar)
            ? _swfTab.stuetzstellen : null,
          /* v1073-WGAA-3 · Welcher Ausschuss den Faktor abgeleitet hat,
           * gehoert an die Zahl — sonst sieht ein Leser nicht, ob sie
           * ueberhaupt fuer seinen Ort gilt. */
          sachwertfaktor_ausschuss: (_swfTab && _swfTab.ausschuss) || null,
          /* v1099-WQL · Und der Weg dorthin, wo er steht. Gerade beim
           * Sachwertfaktor ist das haeufig die einzige Auskunft: 39 von 73
           * NRW-Gebieten haben keinen, und in den meisten Laendern fuehren
           * wir noch gar keinen. Ein Link ist dort mehr wert als ein
           * Grund-Code. */
          sachwertfaktor_quelle_link: (_swfQuelle && _swfQuelle.quelle_link) || null,
          /* v1107-WNACH - DER QUELLENVERMERK IST EINE RECHTLICHE AUFLAGE,
             keine Fussnote. Die Brandenburger Saetze stehen unter
             dl-de/by-2-0: Namensnennung ist PFLICHT, und ohne sie darf die
             Zahl in keinen Kundenbericht. Sie lag an jedem Registersatz und
             kam im Bericht nie an. */
          sachwertfaktor_quellenvermerk: (_swfTab && _swfTab.quellenvermerk) || null,
          sachwertfaktor_lizenz: (_swfTab && _swfTab.lizenz) || null,
          sachwertfaktor_quelle_url: (_swfTab && _swfTab.quelle_url) || null,

          /* ═══ v1402 · AUS WELCHEM JAHRGANG DIE ZAHL STAMMT ══════════════
             MARCELS ANSTOSS: „für bayern und rheinland-pfalz gibt es vlt
             alte berichte die umsonst sind aus 2025 oder 2024? dann könnte
             man diese verwenden und einen vermerk daran setzen."

             Der Vermerk fehlte. Der Registersatz trägt `stichtag`,
             `berichtsjahr` und `modellversion` seit jeher, und
             `gutachterausschuss.js` reicht sie auch heraus (Z. 492–494) —
             HIER endete der Weg. Der Kunde sah einen Sachwertfaktor, ohne
             zu erfahren, aus welchem Berichtsjahr er stammt.

             OHNE DIESE ANGABE IST EIN ÄLTERER JAHRGANG NICHT VERWENDBAR.
             § 10 ImmoWertV verlangt Modellkonformität zum
             Wertermittlungsstichtag; ein Faktor von 2014 an einem Stichtag
             2026 ist es nicht. Mit der Angabe wird er zu etwas anderem:
             einer belegten, datierten Auskunft, die der Anwender selbst
             einordnen kann. Genau das ist der Unterschied, den Marcels
             Vorschlag braucht.

             GEMESSEN am 15.09.2026 als Anlass: Bayern verkauft ältere
             Jahrgänge deutlich billiger (Straubing 2024 für 20 € gegen
             2026 für 60 €), Coburg gibt die Jahrgänge 2014 und 2016 sogar
             gebührenfrei ab. Über die 13 Berichte mit Sachwertfaktor
             gerechnet: 610 statt 725 €, wenn man auf den jeweils
             günstigsten Jahrgang ab 2022 geht. */
          sachwertfaktor_berichtsjahr: (_swfTab && _swfTab.berichtsjahr != null)
            ? _swfTab.berichtsjahr : null,
          sachwertfaktor_stichtag: (_swfTab && _swfTab.stichtag) || null,
          sachwertfaktor_modellversion: (_swfTab && _swfTab.modellversion) || null,
          /* Wie alt die Zahl im laufenden Jahr ist, in JAHREN. Nur die
             Messung, keine Bewertung — wer sie liest, entscheidet selbst.
             Bezug ist bewusst das laufende Jahr: `ref` trägt keinen
             Wertermittlungsstichtag, und eine ehrliche Näherung ist besser
             als ein Feld, das es nicht gibt. */
          sachwertfaktor_alter_jahre: (function () {
            const bj = Number(_swfTab && _swfTab.berichtsjahr);
            if (!Number.isFinite(bj) || bj < 1990) return null;
            return _wst.datum.getFullYear() - bj;   /* v3010 · zum Stichtag */
          })(),

          sachwertfaktor_tabellenwert: (_swfTab && _swfTab.tabellenwert) || null,
          sachwertfaktor_korrekturen: (_swfTab && _swfTab.verfuegbar
            && (_swfTab.korrektur_rnd != null || _swfTab.korrektur_bgf != null))
            ? { rnd: _swfTab.korrektur_rnd, bgf: _swfTab.korrektur_bgf,
                nicht_korrigiert: _swfTab.nicht_korrigiert || null }
            : null,
          verfahren: _sw.verfahren,
          /* v1075-WHER-1 · Herkunft durchreichen: gewogene Stufe, Bauteile,
           * Garage, Aussenanlagen, Hinweise. Die Staffel kam an, ihr Weg
           * nicht — Zahlen ohne Herleitung sind im Dossier wertlos. */
          hinweise: (_sw.hinweise && _sw.hinweise.length) ? _sw.hinweise : null,
          ausstattung_gewogen: _sw.ausstattung_gewogen || null,
          bauteile_hk_eur: _sw.bauteile_hk_eur != null ? _sw.bauteile_hk_eur : null,
          bauteile_detail: _sw.bauteile_detail || null,
          garage: _sw.garage || null,
          aussenanlagen_eur: _sw.aussenanlagen_eur != null ? _sw.aussenanlagen_eur : null,
          aussenanlagen_herkunft: _sw.aussenanlagen_herkunft || null,
          /* v1056-WSW-3 · Die Zwischenwerte, die die Karte braucht. */
          bodenwert_eur: _sw.bodenwert_eur != null ? _sw.bodenwert_eur : null,
          gebaeude_sachwert_eur: _sw.gebaeude_sachwert_eur != null ? _sw.gebaeude_sachwert_eur : null,
          restnutzungsdauer_jahre: _sw.restnutzungsdauer_jahre != null ? _sw.restnutzungsdauer_jahre : null,
          gesamtnutzungsdauer_jahre: _sw.gesamtnutzungsdauer_jahre != null ? _sw.gesamtnutzungsdauer_jahre : null,
          /* v1061-WFUS-3 · Der tatsaechlich verwendete NHK-Kennwert. */
          nhk_eur_qm_bgf: _sw.nhk_eur_qm_bgf != null ? _sw.nhk_eur_qm_bgf : null,
          /* Ohne Sachwertfaktor ist es eine Herstellungskostenrechnung.
           * Das steht so in den Warnungen des Rechenkerns — der Bericht
           * muss es genauso sagen und darf die Zahl nicht als drittes
           * gleichrangiges Verfahren fuehren. */
          vorlaeufig: !_sw.marktangepasst,
          bezeichnung: _sw.marktangepasst ? 'Sachwert' : 'vorläufiger Sachwert',
          hinweis_kurz: _sw.marktangepasst ? null
            : 'ohne Sachwertfaktor — Herstellungskosten, kein Marktwert',
        };
        _sw.warnungen.forEach((w) => { if (out.notes.indexOf(w) < 0) out.notes.push(w); });
        _sw.hinweise.forEach((h) => { if (out.notes.indexOf(h) < 0) out.notes.push(h); });
        /* v1028 · Kein vorzeitiges return: der Vergleichsblock unten setzt
         * out.comparison und den Spread. Frueher aussteigen hiesse, den
         * Sachwert zu haben und die Gegenueberstellung zu verlieren. */
        _nhkFertig = true;
      } else if (_sw.grund_code === 'bodenwert_fehlt') {
        /* v2595 · ohne Bodenwert kein Sachwert - und auch kein Pauschalweg darunter,
           der dieselbe Luecke mit einer anderen Zahl fuellte. Der Rechenweg bleibt. */
        out.sachwert = { available: false, grund: _sw.grund, grund_code: 'bodenwert_fehlt',
          gebaeude_sachwert_eur: _sw.gebaeude_sachwert_eur ?? null, staffel: _sw.staffel };
        if (out.notes.indexOf(_sw.grund) < 0) out.notes.push(_sw.grund);
        _nhkFertig = true;
      } else {
        _nhkGrundFehlt = _sw.grund || null;   /* v2390 */
      }
    }

    const _typUnbekannt = !ref.property_type;
    /* v1839 · Gewerbe und Garage sind KEINE fehlende Angabe. Sie sind
       eine Angabe, für die dieser Dienst kein Verfahren hat. Der
       Unterschied ist für den Nutzer der ganze: beim einen soll er etwas
       ergänzen, beim anderen gibt es nichts zu ergänzen. */
    const _typ = String(ref.property_type || '').toLowerCase();
    const _gewerblich = (_typ === 'gewerbe' || _typ === 'garage');
    if (_nhkFertig) { /* WNHK-6: Sachwert steht bereits aus der NHK-Rechnung */ }
    else if (_gewerblich) {
      out.sachwert = { available: false,
        grund: _typ === 'garage'
          ? 'Garagen und Stellplätze werden in diesem Bericht nicht eigenständig '
            + 'bewertet — sie gehören als Zubehör zum Hauptobjekt.'
          : 'Für gewerblich genutzte Objekte führt dieser Bericht kein Verfahren. '
            + 'Die Normalherstellungskosten der Anlage 4 ImmoWertV, die hier '
            + 'hinterlegt sind, gelten für Wohnnutzung; eine Bewertung darüber '
            + 'wäre nicht modellkonform (§ 10 ImmoWertV).' };
      out.notes.push(_typ === 'garage'
        ? 'Sachwert nicht ausgewiesen: Garagen sind kein eigenständiges Bewertungsobjekt.'
        : 'Sachwert nicht ausgewiesen: gewerbliche Nutzung. Für Büro, Geschäftshaus, '
          + 'Hotel und sonstiges Gewerbe braucht es die gewerblichen NHK-Typen — '
          + 'die sind hier nicht hinterlegt.');
    }
    else if (_typUnbekannt) {
      out.sachwert = { available: false,
        grund: 'Objekttyp nicht angegeben — ohne ihn ist die richtige NHK-Tabelle nicht bestimmbar.' };
      out.notes.push('Sachwert nicht ausgewiesen: Der Objekttyp fehlt. Bitte im Formular ergänzen.');
    } else if (istWohnung) {
      out.sachwert = {
        available: false,
        /* v1047-WSWE-2 · Der alte Text behauptete, die Bruttogrundflaeche
         * fehle — auch dann, wenn sie laengst im Formular stand. Er stammt
         * aus der Zeit, als das Feld noch gar nicht erfassbar war. */
        grund: _bgfWhg > 0
          ? 'Sachwert nicht ausgewiesen: die Bruttogrundfläche liegt vor, aber die '
            + 'Standardstufe fehlt. Ohne sie ist nicht bestimmbar, welcher der drei '
            /* v1052-WSTD-1 · Bei Mehrfamilienhaeusern (4.1 bis 4.3) kennt
             * Anlage 4 nur die Stufen 3 bis 5 — drei Kennwerte, nicht fuenf.
             * Der Text stammt aus der Zeit, als der Sachwert nur fuer
             * Haeuser lief. Zwischen Stufe 3 und 5 liegen bei 4.1 rund
             * 44 Prozent (825 gegen 1.190 EUR je m2 BGF). */
            + 'NHK-Kennwerte gilt — zwischen Stufe 3 und Stufe 5 liegen rund 44 Prozent, zu viel, '
            + 'um sie zu mitteln. Standardstufe ergänzen, dann rechnet er.'
          : 'Sachwert nicht ausgewiesen: für eine Eigentumswohnung wird die '
            + 'Bruttogrundfläche der Wohnung benötigt. Die Näherung aus der '
            + 'Wohnfläche ist im Mehrfamilienhaus zu ungenau (Treppenhaus, Keller, '
            + 'Gemeinschaftsflächen). Brutto-Grundfläche (BGF) ergänzen, dann rechnet er.',   /* v2383: „führt ohnehin das Vergleichswertverfahren" stimmte bei ETW in Objekten bis 2 WE nicht */
      };
      out.notes.push(_bgfWhg > 0 ? out.sachwert.grund : 'Sachwert nicht ausgewiesen: Für eine Eigentumswohnung fehlt die Brutto-Grundfläche (BGF); eine Näherung aus der Wohnfläche wäre im Mehrfamilienhaus zu ungenau — lieber keine Zahl als eine falsche. Mit der BGF rechnet das Sachwertverfahren nach NHK 2010. Der Ertragswert bleibt.');   /* v2383 */
    } else if (_istMfh) {
      /* v2277 · Der vereinfachte Weg unten rechnet mit EFH-Kosten und dem
         EFH-Faustwert fuer die BGF - fuer ein Mehrfamilienhaus die falsche
         Grundlage. Lieber keine Zahl als eine falsche. */
      out.sachwert = { available: false,
        grund: 'Sachwert nicht ausgewiesen: für ein Mehrfamilienhaus bestimmt die Zahl der '
          + 'Wohnungen den NHK-Gebäudetyp (Anlage 4 ImmoWertV: 4.1 bis 6, 4.2 bis 20, 4.3 darüber). '
          + 'Wohnungszahl und Standardstufe ergänzen, dann rechnet er.' };
      out.notes.push('Sachwert nicht ausgewiesen: Mehrfamilienhaus ohne bestimmbaren NHK-Gebäudetyp.');
    } else if (wfl && buildYear) {
      /* v2277 · Auch dieser Weg rechnet mit DER Restnutzungsdauer des
         Berichts (Anlage 2, wenn Punkte vorliegen) - nicht mit GND - Alter. */
      try { const _rE = _rndEinheitlich(GND_JAHRE); if (Number(_rE) > 0) rnd = _rE; } catch (e) {}
      const bgf = wfl * BGF_FAKTOR;
      const hkNeubau = bgf * NHK_EFH_BGF * BPI(_wst.datum);
      const alterswertfaktor = rnd != null ? rnd / GND_JAHRE : null;
      const gebaeudeSachwert = alterswertfaktor != null ? hkNeubau * alterswertfaktor : null;
      /* ══ v2595 · OHNE BODENWERT KEIN SACHWERT (§ 35 Abs. 2 ImmoWertV) ══════
         Bis v2594 wies dieser Weg ohne Grundstuecksflaeche oder Bodenrichtwert den
         reinen Gebaeudewert als „Sachwert" aus (mit einer Notiz). § 35 Abs. 2: der
         vorlaeufige Sachwert ist die Summe aus baulichen Anlagen, Aussenanlagen UND
         Bodenwert - ohne ihn ist er nicht bestimmt. Gemessen am 21.10.2026 auf Staging:
         5 von 130 Berichten mit Sachwert (mb.market_reports, zuletzt 14.09.2026). */
      if (gebaeudeSachwert != null && bodenwert == null) {
        out.sachwert = { available: false, grund_code: 'bodenwert_fehlt',
          gebaeude_sachwert_eur: Math.round(gebaeudeSachwert),
          grund: 'Sachwert nicht ausgewiesen: der Bodenwert fehlt (Grundstücksfläche oder Bodenrichtwert). '
            + 'Der Sachwert besteht aus Gebäude UND Boden (§ 35 Abs. 2 ImmoWertV); ein reiner Gebäudewert ist keiner. '
            + 'Grundstücksfläche bzw. Bodenrichtwert ergänzen, dann rechnet er.' };
        out.notes.push(out.sachwert.grund);
      } else
      if (gebaeudeSachwert != null) {
        const vorl = (bodenwert || 0) + gebaeudeSachwert;
        const sachwert = Math.round(vorl * SACHWERTFAKTOR / 1000) * 1000;
        out.sachwert = {
          available: true,
          bodenwert_eur: bodenwert,                       // null wenn Grundstueck/BRW fehlt
          bgf_sqm: Math.round(bgf),
          herstellungskosten_neubau_eur: Math.round(hkNeubau),
          alter_jahre: nowYear - buildYear,
          restnutzungsdauer_jahre: rnd,
          alterswertminderung_faktor: round(alterswertfaktor, 3),
          gebaeude_sachwert_eur: Math.round(gebaeudeSachwert),
          sachwertfaktor: SACHWERTFAKTOR,
          value_eur: sachwert,
          bodenwert_fehlt: bodenwert == null,
        };
        /* ══ v2390 · DER PAUSCHALWEG IST VORLAEUFIG ═══════════════════════
           835 €/m² BGF × Wohnfläche × 1,35 × Baupreisindex, Faktor 1,0: das
           ist weder ein NHK-Kennwert der richtigen Tabelle noch marktangepasst.
           Bis hier fehlte `vorlaeufig` - die Zahl zaehlte deshalb im Spread,
           in Min/Max und als „gerechnetes" fuehrendes Verfahren mit, obwohl
           der vorlaeufige NHK-Sachwert ohne Faktor laengst draussen blieb.
           Marcel 19.10.2026: raus aus Spread und Wahl, und sagen, was fehlt. */
        const _fehltSw = [];
        if (!((p && p.nhk_typ) || ref.nhk_typ)) _fehltSw.push('Gebäudetyp nach NHK 2010');
        if (!((p && p.standardstufe) || ref.standardstufe)) _fehltSw.push('Standardstufe');
        const _fehltTxt = _fehltSw.length ? _fehltSw.join(' und ')
          : (_nhkGrundFehlt ? String(_nhkGrundFehlt).replace(/\.$/, '') : 'ein Kostenkennwert der NHK 2010');
        Object.assign(out.sachwert, {
          vorlaeufig: true, pauschal: true,
          bezeichnung: 'vereinfachter Sachwert (Pauschalansatz), vorläufig',
          hinweis_kurz: 'Pauschalansatz ohne NHK-Kennwert und ohne Marktanpassung — kein Marktwert',
          fehlt: _fehltSw.length ? _fehltSw : null,
          grund_vorlaeufig: 'Vereinfachter Sachwert (Pauschalansatz 835 €/m² BGF, BGF aus der '
            + 'Wohnfläche genähert, Sachwertfaktor 1,0), vorläufig: der Sachwert nach NHK 2010 '
            + 'ließ sich nicht rechnen — es fehlt ' + _fehltTxt + '. Mit dieser Angabe rechnet '
            + 'das Sachwertverfahren; bis dahin bleibt diese Zahl aus Verfahrensvergleich '
            + 'und Verfahrenswahl heraus.',
        });
        out.notes.push(out.sachwert.grund_vorlaeufig);
        /* v2241 · Derselbe Grundsatz wie im NHK-Kern (nhk2010.js): bOM wirken
           NACH der Marktanpassung, und dieser Weg hat keine. Ohne den Satz
           saehe es aus, als waeren die Sanierungskosten vergessen worden. */
        const _bomS = Number(ref.bom_eur);
        if (ref.bom_eur != null && Number.isFinite(_bomS) && _bomS !== 0) {
          out.sachwert.bom_nicht_angesetzt_eur = Math.round(_bomS);
          out.notes.push('Die besonderen objektspezifischen Grundstücksmerkmale ('
            + Math.round(_bomS).toLocaleString('de-DE') + ' €) wirken im vorläufigen Sachwert nicht: '
            + 'sie werden nach der Marktanpassung angesetzt, und dieser Sachwert ist unangepasst.');
        }
        /* v955-etw: SACHWERTFAKTOR = 1.0 heisst "keine Marktanpassung", nicht
         * "Marktanpassung ergibt 1,0". Eine Spanne (bis v2992 „0,8-1,3") ist nicht belegt und wird nicht genannt.
         * Wer das nicht weiss, liest den Sachwert als Verkehrswert. */
        out.notes.push('Sachwertfaktor 1,0 angesetzt: Ohne Daten des örtlichen Gutachterausschusses erfolgt KEINE Marktanpassung. Die allgemeinen Wertverhältnisse kommen im Sachwertverfahren erst über den Sachwertfaktor hinein (ImmoWertA zu § 7, § 21 Abs. 3 ImmoWertV) – der ausgewiesene Sachwert ist deshalb unangepasst, nur eine Plausibilitätsrechnung und kein Marktwert.');   /* v2993: die Spanne „0,8 bis 1,3" war unbelegt */
        if (!istHaus && !istWohnung) out.notes.push('Objektart nicht eindeutig – Sachwert mit EFH-Ansatz gerechnet. Bei Nicht-Wohnnutzung ist er nicht belastbar.');
      }

    }

    /* ── v1614-WGRD · DER WEG ZUR QUELLE UEBERLEBT DEN NICHTTREFFER ──
     *
     * `sachwertfaktor_quelle_link` wurde bis hierher NUR im Zweig
     * `_sw.wert != null` gesetzt. Fehlt aber der Objekttyp, die
     * Bruttogrundflaeche oder die Standardstufe, entsteht
     * `out.sachwert = { available:false, grund:… }` — und mit ihm
     * verschwand der Link, obwohl der zustaendige Ausschuss bekannt ist.
     *
     * Das war genau verkehrt herum: wo kein Wert steht, ist der Weg zur
     * Quelle die EINZIGE Auskunft, die wir geben koennen.
     *
     * Steht BEWUSST hier unten, ausserhalb des property_type-Deckels:
     * der erste Anlauf lag innerhalb und feuerte deshalb in genau den
     * Faellen nicht, fuer die er gebaut war. Eine Stelle fuer alle
     * Zweige, damit ein spaeter ergaenzter ihn nicht wieder verliert. */
    if (out.sachwert && !out.sachwert.sachwertfaktor_quelle_link
        && _swfQuelle && _swfQuelle.quelle_link) {
      out.sachwert.sachwertfaktor_quelle_link = _swfQuelle.quelle_link;
    }

    /* WKERN-2 · ERTRAGSWERT ueber den gemeinsamen Kern.
     * Die Formel ist dieselbe. Neu ist, woher die Parameter kommen: Liegenschafts-
     * zins und Bewirtschaftungskosten waren hier fest verdrahtet (3,0 % und
     * pauschal 23 %). Jetzt setzt der Aufrufer sie ueber `params`; fehlt etwas,
     * greifen dieselben Pauschalen wie bisher. Ein Kern, zwei Genauigkeitsgrade.
     */
    const rentSqm = rent && _num(rent.median_per_sqm);
    /* v1059-WMIET-5 · Die Miete, die der Ertragswert kapitalisiert.
     * Traegt der Zinssatz den Vermerk agvga_nrw_2016 und liegt eine
     * Mietpreisuebersicht vor, fuehrt die amtliche Miete — Paragraf 10:
     * derselbe Modellansatz, aus dem der Zinssatz abgeleitet wurde.
     * Sonst bleibt es beim Portalangebot, unveraendert. */
    /* ══ v2600 · E1 · DER ANKER DER MARKTUEBLICHKEIT IST DER SATZ DES AUSSCHUSSES ══
       Marcel 21.10.2026: „am Satz des Ausschusses messen". § 10 ImmoWertV: der
       Liegenschaftszins gilt nur mit der Miete, aus der er abgeleitet wurde. Bis v2595
       war das Band min(amtlich, Angebot) x 0,7 bis max(…) x 1,15 - gemessen an
       Angebotsmieten, nicht am Modell (Gutachterpruefung: Bismarckstr. 27 rechnete
       9,66 €/m² gegen Ø 6,70 des Satzes Lippe 2025). Jetzt, in dieser Rangfolge:
         1  amtliche Miete/Modellmiete des Ausschusses (Mietpreisuebersicht), wo das
            Modell des verwendeten Zinses sie verlangt (AGVGA-NRW-Vermerk oder derselbe
            Ausschuss) und sie fuer das Objekt gilt (fuehrend) - Rueckkehr zu v1059
         2  Ø Miete des VERWENDETEN Liegenschaftszins-Satzes (modellansaetze)
         3  v2993: die Bestandsmiete des Zensus 2022 (Gemeinde vor Kreis, Klasse nach
            Baujahr und Wohnungsgroesse), mit dem Nettokaltmietenindex auf den Stichtag
            fortgeschrieben (lib/zensus_miete.js). Die Ausschuesse leiten ihre Zinsen aus
            TATSAECHLICHEN Mieten ab, § 256 BewG gehoert zu den Bestandsmieten der
            Anlage 39 BewG - die Angebotsmiete passt zu keinem der Modelle (§ 10,
            ImmoWertA zu § 31 b und zu § 33). Am Markt 9: 8,40 Angebot gegen 5,59 Zensus.
         4  nur wenn alles fehlt: die Angebotsmiete (aktueller Marktdurchschnitt),
            gekennzeichnet. Ein Abschlag wird nicht erfunden: Inserate liegen laut
            empirica 273/2024 im Mittel 17 % (11 bis 29 %) ueber den Neuvertragsmieten,
            gemessen nur in den zehn teuersten Staedten. (Bis v2992 stand hier
            „-7 % bis +29 %" - die -7 % waren die Differenz der Mietsteigerung in Koeln.)
       _refQm ist ab hier der Anker: Mitte des Bandes, Ansatz ausserhalb des Bandes und
       Miete der leeren Wohnungen (Marcel 21.10.: voll vermietet). */
    const _amtM = (p.amtliche_miete && p.amtliche_miete.verfuegbar && _num(p.amtliche_miete.miete_qm)) ? p.amtliche_miete : null;
    const _gleicherAusschuss = !!(_amtM && _amtM.ausschuss && p.lzs_ausschuss && p.lzs_aus_register
      && String(_amtM.ausschuss).trim() === String(p.lzs_ausschuss).trim());
    const _amtVerlangt = !!(_amtM && (['agvga_nrw_2016'].indexOf(String(p.modellversion || '')) >= 0 || _gleicherAusschuss));
    const _amtFuehrt = _amtVerlangt && _amtM.fuehrend !== false;
    const _satzMiete = (function () {
      try { const D = modellDurchschnitte(p.lzs_modellansaetze || null); return D.miete != null ? { qm: D.miete, feld: D.miete_feld } : null; }
      catch (e) { return null; }
    })();
    const _r2a = (x) => Math.round(x * 100) / 100;
    /* ══ v3343 · ANKER = VERGLEICHSMIETE DER WOHNUNG (Marcel 12.11.2026) ══════════════════════
       ImmoWertA 5.(3).2 zu § 31 Abs. 2: Grundlage der marktueblich erzielbaren Ertraege ist „insbesondere
       die ortsuebliche Vergleichsmiete aus geeigneten Mietspiegeln"; das AGVGA-NRW-Modell prueft die Miete
       bei der Zinsableitung am Mietspiegel (GMB Paderborn 2024 S. 38 f.) - der Anker ist modellkonform.
       Gemessen 12.11.2026 Am Quittengarten 12 (Buende): Ist 7,03-8,36 €/m² gegen die Ø Miete des
       Zinssatzes 5,50 (Kreisstichprobe aller Baujahre und Groessen) - alle acht Wohnungen „ueber dem Band",
       Bestand und Zielbild gleich. Neue Rangfolge (lib/mietanker.js, je Wohnung nach ihrer Flaeche):
         1  Mietspiegel-Werte der Gemeinde (frei), eingeordnet nach den Merkmalen; Band = Spanne, mind. ± 20 %
         2  amtliche Miete des Gutachterausschusses (vom Zinsmodell verlangt, sonst ortsuebliche Uebersicht)
         3  DealPilot-Naeherung der Vergleichsmiete (Zensus x Kalibrierfaktor, MAPE 7,5 % gegen 59 freie
            Mietspiegel) - genauer als die Ø Miete der Zinsstichprobe, die weder Baujahr noch Groesse kennt
         4  Ø Miete des Liegenschaftszinssatzes, 5 Zensus, 6 Angebotsmiete - wie bisher als Rueckfall
       Stufe D (§ 256 BewG) bleibt bei der alten Rangfolge (Anlage 39 BewG, Modellkonformitaet, v2996). */
    const _vglK = p.vergleichsmiete_kontext || null;
    const _ehWfl = (function () {
      const l = Array.isArray(ref.einheiten_miete) ? ref.einheiten_miete.filter((e) => _num(e && e.wfl)) : [];
      if (l.length) return l.reduce((a, e) => a + Number(e.wfl), 0) / l.length;
      /* D4 · Wohnungszahl nach EINER Regel (naeherung.js): ZFH ohne Angabe = 2, Reihenhaus nie geteilt */
      const u = msWohnungszahl(ref.property_subtype || ref.property_type, ref.units), wf = _num(ref.living_area);
      return wf ? (u > 1 ? wf / u : wf) : null;
    })();
    const _vglHaus = (_vglK && p.lzs_stufe !== 'D') ? vergleichsmieteWohnung(_vglK, _ehWfl) : null;
    const _vglAnker = (v) => ({ qm: _r2a(v.qm), stufe: v.quelle === 'mietspiegel' ? 'mietspiegel' : 'naeherung', etikett: v.etikett,
      quelle: v.herkunft + (v.einordnung ? ' · ' + v.einordnung.text : ''), vgl: v, je_wohnung: true });
    const _anker0 = _amtFuehrt
      ? { qm: _r2a(_num(_amtM.miete_qm)), stufe: 'amtlich',
          /* v2670 · Marcel 21.10.: jenseits der Groessentabelle gilt die Randklasse - im Etikett gekennzeichnet */
          etikett: 'amtliche Miete des Gutachterausschusses' + (_amtM.ausserhalb_tabelle && _amtM.groessenklasse_kurz ? ' (' + _amtM.groessenklasse_kurz + ')' : ''),
          groessenklasse_hinweis: _amtM.ausserhalb_tabelle ? (_amtM.ausserhalb_hinweis || null) : null,
          quelle: _amtM.quelle || 'Mietpreisübersicht des Gutachterausschusses' }
      : _satzMiete
        ? { qm: _r2a(_satzMiete.qm), stufe: 'satz_mittel', etikett: 'Ø Miete des Liegenschaftszinssatzes', feld: _satzMiete.feld,
            quelle: 'Ø Miete der Kauffälle, aus denen ' + (p.lzs_ausschuss || 'der Gutachterausschuss') + ' den Liegenschaftszins'
              + (p.lzs_berichtsjahr ? ' ' + p.lzs_berichtsjahr : '') + ' abgeleitet hat' }
        /* v2993b · die amtliche Mietpreisuebersicht des Ausschusses auch dann, wenn das Zinsmodell sie
           nicht verlangt - sie ist oertlicher und juenger als der Zensus (ImmoWertA zu § 5 Abs. 3:
           Grundlage ist „insbesondere die ortsuebliche Vergleichsmiete"). Gemessen 27.10.2026:
           Hermannstr. 9 Huellhorst und Loehner Str. 278 fielen sonst auf den Zensus. */
        /* v2996 · Rechnet der Zins mit § 256 BewG (Stufe D), gehoert die Bestandsmiete dazu (Anlage 39
           BewG, Modellkonformitaet § 10) - dann Zensus vor der Mietpreisuebersicht. */
        : (_amtM && _amtM.fuehrend !== false && !(p.lzs_stufe === 'D' && p.zensus_miete && _num(p.zensus_miete.qm) > 0))
          ? { qm: _r2a(_num(_amtM.miete_qm)), stufe: 'amtlich', etikett: 'amtliche Miete des Gutachterausschusses'
                + (_amtM.ausserhalb_tabelle && _amtM.groessenklasse_kurz ? ' (' + _amtM.groessenklasse_kurz + ')' : ''),
              groessenklasse_hinweis: _amtM.ausserhalb_tabelle ? (_amtM.ausserhalb_hinweis || null) : null,
              quelle: _amtM.quelle || 'Mietpreisübersicht des Gutachterausschusses', nicht_vom_modell_verlangt: true }
        : (p.zensus_miete && _num(p.zensus_miete.qm) > 0)
          ? { qm: _r2a(_num(p.zensus_miete.qm)), stufe: 'zensus', etikett: 'Bestandsmiete Zensus 2022, fortgeschrieben',
              quelle: p.zensus_miete.text || p.zensus_miete.quelle, zensus: p.zensus_miete,
              angebot_qm: rentSqm > 0 ? _r2a(rentSqm) : null }
          : (rentSqm > 0
            ? { qm: _r2a(rentSqm), stufe: 'angebot', etikett: 'Angebotsmiete (aktueller Marktdurchschnitt)',
                quelle: 'aktueller Marktdurchschnitt der Angebotsmieten' }
            : null);
    /* v3343 · Einsortieren: Mietspiegel vor allem, Naeherung vor Ø-Satzmiete/Zensus/Angebot */
    /* D9 · endet der Mietspiegel vor der Wohnung, steht der Weg dorthin am Anker */
    const _msEnde = (_vglK && !_vglHaus && p.lzs_stufe !== 'D') ? mietspiegelEndeHinweis(_vglK, _ehWfl) : null;
    const _ankerRoh = !_vglHaus ? _anker0
      : (_vglHaus.quelle === 'mietspiegel' ? _vglAnker(_vglHaus)
        : ((_anker0 && _anker0.stufe === 'amtlich') ? _anker0 : _vglAnker(_vglHaus)));
    /* D10 · 30.11.2026 · Prüfbericht D9 Befund 1 (Option B auch im Wertkern): endet der Mietspiegel vor der Wohnung,
       springt KEINE Zensus-, Näherungs- oder Ø-Satz-Stufe ein. Erlaubt bleiben gemessene Quellen mit eigener
       Kennzeichnung: amtliche Übersicht, die Angebotsmiete (ausdrücklich als Ersatz) und die Ist-Miete (über
       mieteNachBand, ohne Band ungeprüft und so benannt). Fehlt alles, rechnet der Ertragswert nicht. */
    const _anker = !_msEnde ? _ankerRoh
      : ((_ankerRoh && _ankerRoh.stufe === 'amtlich') ? _ankerRoh
        : (rentSqm > 0 ? { qm: _r2a(rentSqm), stufe: 'angebot',
            etikett: 'Ersatz: Angebotsmiete (aktueller Marktdurchschnitt), Mietspiegel endet',
            quelle: 'aktueller Marktdurchschnitt der Angebotsmieten' } : null));
    if (_anker && _anker !== _anker0 && _anker0) _anker.ersetzt = { stufe: _anker0.stufe, etikett: _anker0.etikett, qm: _anker0.qm };
    if (_anker && _msEnde) _anker.mietspiegel_ende = _msEnde;
    if (_anker && _amtVerlangt && !_amtFuehrt && _amtM.ausserhalb_hinweis) _anker.amtlich_nicht_fuehrend = _amtM.ausserhalb_hinweis;
    const _refQm = _anker ? _anker.qm : null;
    /* ══ v2367 · DIE IST-MIETE, WENN SIE MARKTUEBLICH IST (§ 31 Abs. 2 ImmoWertV) ══
       Marcel 18.10.2026: „Ertragswert wird ja eigentlich immer mit der Ist-Miete
       berechnet" - § 31 Abs. 2 verlangt die MARKTUEBLICH erzielbaren Ertraege;
       eine Ist-Miete im marktueblichen Rahmen IST das, und die Liegenschaftszins-
       saetze der Ausschuesse sind aus Kauffaellen mit ihren tatsaechlichen Mieten
       abgeleitet (Bielefeld 2025: MFH Ø 7,70 €/m², Angebote 9,47) - § 10.
       Gemessen am 17.10.2026, Westerfeldstr. 140: Angebotsmiete 9,47 €/m² ergab
       810.000 €, die Ist-Miete 8,19 €/m² rund 726.000 € - der Kaufpreisschnitt
       des Ausschusses (1.820 €/m² x 390 m²) liegt bei 709.800 €.
       Rahmen: hoechstens 30 % unter oder ueber der Vergleichsmiete (amtlich,
       sonst Angebotsmedian). Ausserhalb gilt die Vergleichsmiete; die Ueber-
       oder Untervermietung ist ein besonderes objektspezifisches Merkmal
       (§ 8 Abs. 3) und wird benannt, nicht stillschweigend kapitalisiert. */
    const _wflIst = _num(ref.living_area);
    /* ══ v2520 · LEERSTAND: IST-MIETE NUR AUF DIE VERMIETETE FLAECHE ═══════
       Marcel 20.10.2026: der Rohertrag steht mit der marktueblich erzielbaren
       Miete fuer ALLE Einheiten (§ 31 Abs. 2 ImmoWertV). Die Ist-Miete gehoert
       deshalb nur auf die Flaeche, fuer die sie gezahlt wird, und wird dort gegen
       das Band geprueft; leere Einheiten gehen mit der Vergleichsmiete ein.
       Bis v2519 teilte der Kern die Ist-Miete durch die GESAMTE Wohnflaeche,
       die leere Wohnung eingeschlossen - gemessen am Demo-MFH (378 m², WE 5 mit
       68 m² leer): 5,99 statt 7,31 €/m², damit unter der unteren Bandkante und
       der Rohertrag rund 5.000 €/Jahr zu niedrig.
       Quelle: die MFH-Einheiten (DealPilotObjectMapper.leerstandAus, nur mit
       mindestens einer leeren UND einer vermieteten Wohnung, ohne Gewerbe).
       Ohne diese Angabe - oder ohne Vergleichsmiete fuer die leere Flaeche -
       rechnet alles wie bisher. Die Einheitenflaechen werden auf die
       Wohnflaeche des Objekts umgelegt, damit die Summe dieselbe bleibt. */
    const _lsR = (ref.leerstand && typeof ref.leerstand === 'object' && !(ref.gewerbe && _num(ref.gewerbe.wfl_gewerbe))
      && _num(ref.leerstand.wfl_leer) && _num(ref.leerstand.wfl_vermietet) && _num(ref.leerstand.ist_monat_vermietet)
      && _wflIst > 0 && _refQm > 0) ? ref.leerstand : null;
    const _ls = _lsR ? (function () {
      const f = _wflIst / (_lsR.wfl_leer + _lsR.wfl_vermietet);
      const wflV = Math.round(_lsR.wfl_vermietet * f * 100) / 100;
      return { wfl_vermietet: wflV, wfl_leer: Math.round((_wflIst - wflV) * 100) / 100,
               n_leer: _lsR.n_leer || null, n_vermietet: _lsR.n_vermietet || null,
               ist_monat_vermietet: _lsR.ist_monat_vermietet, flaeche_umgelegt: Math.abs(f - 1) > 0.005,
               leer_qm: Math.round(_refQm * 100) / 100 };
    })() : null;
    const _istQm = _ls
      ? Math.round(_ls.ist_monat_vermietet / _ls.wfl_vermietet * 100) / 100
      : ((!ref.vacancy && _num(ref.monthly_net_rent) > 0 && _wflIst > 0 && !(ref.gewerbe && _num(ref.gewerbe.wfl_gewerbe)))
        ? Math.round(_num(ref.monthly_net_rent) / _wflIst * 100) / 100 : null);
    /* ══ v2382 · DAS BAND DER MARKTUEBLICHKEIT (Marcel 19.10.2026) ═════════
       Die Mietpreisuebersicht bildet weitgehend BESTANDSmieten ab; marktueblich
       im Sinne von § 27 Abs. 1 / § 31 Abs. 2 ImmoWertV ist die bei
       Neuvermietung erzielbare Miete. Keine der beiden Quellen ist allein der
       Massstab. Band: untere Kante = min(amtlich, Angebot) x 0,7, obere Kante
       = max(amtlich, Angebot) x 1,3; fehlt eine Quelle, zaehlt die andere.
       Ist-Miete im Band -> Ist-Miete. Darueber/darunter -> die jeweilige
       Kante; der Mehr-/Minderertrag ist ein besonderes objektspezifisches
       Grundstuecksmerkmal (§ 8 Abs. 3), nur fuer die gesicherte Restlaufzeit
       des Vertrags. Bis v2381 lag der Rahmen bei ±30 % um EINE Zahl, und
       die Notiz nannte die Angebotsmiete „marktueblich". */
    const _amtQmBand = (p.amtliche_miete && p.amtliche_miete.verfuegbar && _num(p.amtliche_miete.miete_qm))
      ? _num(p.amtliche_miete.miete_qm) : null;
    const _angQmBand = rentSqm > 0 ? rentSqm : null;
    const _bandQ = [_amtQmBand, _angQmBand].filter((x) => x != null);
    void _bandQ;
    /* v2600 · E1 · Band = Anker ± 20 % (MIETBAND). Die drei Vergleichswerte stehen daneben,
       damit Bericht und Pilot-Tafel sagen koennen, woran gemessen ist. */
    const _bandVgl = _anker && _anker.je_wohnung ? bandWohnung(_anker.vgl) : null;   /* v3343 · Spanne, mind. ± 20 % */
    const _band = _anker ? {
      anker_qm: _anker.qm, anker_stufe: _anker.stufe, anker_etikett: _anker.etikett, anker_quelle: _anker.quelle,
      unten_qm: _bandVgl ? _bandVgl.unten_qm : Math.round(_anker.qm * (1 - MIETBAND.pct / 100) * 100) / 100,
      oben_qm: _bandVgl ? _bandVgl.oben_qm : Math.round(_anker.qm * BAND_OBEN * 100) / 100, faktor_oben: BAND_OBEN, band_pct: MIETBAND.pct,
      spanne: _bandVgl ? _bandVgl.spanne : null, einordnung: _bandVgl ? (_anker.vgl.einordnung || null) : null,
      je_wohnung: !!_bandVgl, ersetzt: _anker.ersetzt || null,
      amtlich_qm: _amtQmBand, angebot_qm: _angQmBand != null ? Math.round(_angQmBand * 100) / 100 : null,
      satz_qm: _satzMiete ? _r2a(_satzMiete.qm) : null,
      amtlich_nicht_fuehrend: _anker.amtlich_nicht_fuehrend || null,
      mietspiegel_ende: _anker.mietspiegel_ende || null,   /* D10 · Befund 1 */
      regel: _bandVgl
        ? _anker.etikett + ', Band ' + (_anker.vgl.quelle === 'mietspiegel' ? 'Spanne des Mietspiegels' : 'Spanne ca.') + ', mindestens ± ' + MIETBAND.pct + ' % (' + MIETBAND.art + ')'
        : _anker.etikett + ' ± ' + MIETBAND.pct + ' % (' + MIETBAND.art + ')',
    } : null;
    /* ══ v5620 · DIE TOLERANZ DES MODELLS, NICHT DIE DEALPILOT-SETZUNG (§ 10 ImmoWertV) ══
       Marcel 01.12.2026: „je nach Bundesland und Ort richtig rechnen". Nennt das Modell des
       Ausschusses, dessen Zins der Ertragswert nutzt, eine Toleranz fuer die tatsaechliche Miete
       (Register: modellansaetze.rohertrag_toleranz_pct, rohertrag_pruefebene, ..._beleg), gilt
       SIE statt des Bandes ± 20 % (MIETBAND, DealPilot-Setzung). Pruefebene 'objekt': die
       Jahresnettokaltmiete des ganzen Hauses gegen die Summe der marktueblichen Mieten - so
       fuehrt die Kaufpreissammlung die Miete (OGA NI: Selektion „Jahresnettokaltmiete" je
       Kauffall). Innerhalb: Ist-Miete aller vermieteten Wohnungen, keine Mietabweichung.
       Ausserhalb: marktuebliche Miete je Wohnung, die Abweichung je Wohnung als boG (§ 8 Abs. 3).
       Ohne Angabe im Register: unveraendert die DealPilot-Setzung. */
    const _mAns = (p.lzs_modellansaetze && typeof p.lzs_modellansaetze === 'object') ? p.lzs_modellansaetze : null;
    /* v5622 · ganz Deutschland (Marcel 01.12.2026: „das muss überall funktionieren“): zwei Arten der
       Toleranz. art 'anker' (Vorgabe): marktuebliche Miete ± pct. art 'spanne': die Spanne des Mietspiegels,
       um pct von den Spannengrenzen erweitert (pct 0 = genau die Spanne, z. B. Ulm „innerhalb der Spannen“,
       Giessen „max. rund 20 % Abweichung von den Spannengrenzen“). Ohne Spanne am Objekt rechnet 'spanne'
       mit dem Anker ± pct, ohne pct bleibt die DealPilot-Setzung. Ebene 'objekt' oder 'wohnung'. */
    const _mArt = _mAns && _mAns.rohertrag_toleranz_art === 'spanne' ? 'spanne' : 'anker';
    const _mPctRoh = _mAns ? Number(_mAns.rohertrag_toleranz_pct) : NaN;
    /* v5622a · rohertrag_regel (Ernte BW 01.12.2026): 'nur_marktmiete' = das Modell setzt IMMER die Marktmiete an
       (Bruchsal, Boeblingen, Bodenseekreis, Heilbronn) -> Anker ± 0, die Abweichung wird boG. 'ist_miete_unterstellt'
       = das Modell nimmt die Ist-Miete als marktueblich (Ulm Gewerbe) -> Ist ohne Band. 'ohne_zahl' und
       'ohne_pruefregel' -> bewusst die DealPilot-Setzung ± 20 % (vorsichtig, im Register belegt). */
    const _mRegel = _mAns ? (_mAns.rohertrag_regel || null) : null;
    const _mTolPct = _mRegel === 'nur_marktmiete' ? 0 : (_mRegel === 'ist_miete_unterstellt' ? 1000
      : ((_mAns && Number.isFinite(_mPctRoh) && (_mPctRoh > 0 || (_mPctRoh === 0 && _mArt === 'spanne'))) ? _mPctRoh : null));
    const _mEbene = _mTolPct != null ? (_mAns.rohertrag_pruefebene === 'wohnung' ? 'wohnung' : 'objekt') : null;
    /* Grenzen in €/m² aus Anker und (falls vorhanden) Spanne; null = nicht bestimmbar */
    const _mGrenzen = (anker, sp) => {
      if (_mTolPct == null) return null;
      const t = _mTolPct / 100;
      if (_mArt === 'spanne' && sp && Number(sp.unten) > 0 && Number(sp.oben) > 0)
        return { unten: Math.round(Number(sp.unten) * (1 - t) * 100) / 100, oben: Math.round(Number(sp.oben) * (1 + t) * 100) / 100, art: 'spanne' };
      if (!(anker > 0) || !(t > 0 || _mRegel === 'nur_marktmiete')) return null;
      return { unten: Math.round(anker * (1 - t) * 100) / 100, oben: Math.round(anker * (1 + t) * 100) / 100, art: 'anker' };
    };
    const _mText = () => _mRegel === 'nur_marktmiete' ? 'nur marktübliche Miete (Modell des Gutachterausschusses setzt die Ist-Miete nicht an)'
      : _mRegel === 'ist_miete_unterstellt' ? 'Ist-Miete gilt nach dem Modell des Gutachterausschusses als marktüblich' : (_mArt === 'spanne'
      ? 'Spanne des Mietspiegels' + (_mTolPct > 0 ? ' ± ' + String(_mTolPct).replace('.', ',') + ' % an den Grenzen' : '')
      : '± ' + String(_mTolPct).replace('.', ',') + ' %')
      + ' (Modell des Gutachterausschusses, Prüfung ' + (_mEbene === 'wohnung' ? 'je Wohnung' : 'über das ganze Objekt') + ')';
    if (_band && _mTolPct != null) {
      const gB = _mGrenzen(_band.anker_qm, _band.spanne);
      if (gB) {
        _band.unten_qm = gB.unten; _band.oben_qm = gB.oben;
        _band.faktor_oben = _band.anker_qm > 0 ? gB.oben / _band.anker_qm : _band.faktor_oben; _band.band_pct = _mTolPct;
        _band.modell_toleranz = { pct: _mTolPct, art: gB.art, ebene: _mEbene, wortlaut: _mAns.rohertrag || _mAns.miete || _mAns.mietdefinition || null, beleg: _mAns.rohertrag_pruefebene_beleg || null };
        _band.regel = (gB.art === 'spanne' ? '' : _band.anker_etikett + ' ') + _mText();
      }
    }
    const _mnb = mieteNachBand(_istQm, _band, _refQm);   /* v2488 · eine Regel, auch je Wohnung */
    const _istLage = _mnb.lage;
    const _istAbw = (_istQm != null && _refQm > 0) ? (_istQm / _refQm - 1) : null;
    const _istFuehrt = _mnb.fuehrt;
    const _kante = _mnb.kante;
    /* ══ v2540 · DIE BANDPRUEFUNG JE WOHNUNG (Marcel 20.10.2026: „ja") ══════
       ImmoWertA 31.2 a/b: die tatsaechlichen Ertraege gelten, wenn sie in der
       Bandbreite des Marktueblichen liegen - geprueft je Mietverhaeltnis, denn
       Mieterhoehungsmoeglichkeiten gibt es nur je Vertrag; eine Saldierung ueber
       das ganze Haus deckt der Text nicht. Bis v2539 pruefte der Kern die Ist-
       Miete des HAUSES: Demo-MFH WE 1 mit 6,18 €/m² unter der Kante 6,64, das
       Haus mit 7,31 im Band - die Wohnung blieb bei 6,18 (und PotenzialService
       verteilte die Differenz auf die leere Wohnung). Jetzt je Wohnung
       mieteNachBand auf ihre EIGENE Flaeche; Flaechen fuer den Rohertrag auf die
       Wohnflaeche des Objekts umgelegt (wie v2520); leere Wohnungen mit der
       Vergleichsmiete. Ohne Einheitenliste oder ohne Band: wie bisher. */
    /* v2800 · IM WOHN- UND GESCHAEFTSHAUS DIE WOHNUNGEN EBENSO (E1/E2 gelten fuer jede
       Wohnung). Bis v2799 schloss die Bedingung jedes Objekt mit Gewerbe aus: die Wohnungen
       eines WGH gingen nie einzeln gegen das Band, ihre Ist-Miete gar nicht ein (Rohertrag
       Wohnen = Anker x Wohnflaeche), eine Abweichung wurde nie boG - nur die Gewerbe-
       einheiten (v2770/v2790). Jetzt dieselbe Rechnung je Wohnung auf die WOHNflaeche
       (gewerbe.wohnungen, DealPilotObjectMapper.gewerbeAus); die Gewerbeeinheiten pruefen
       weiter gewerbeNachBand gegen ihre eigene Marktmiete - jede Einheit genau einmal.
       Reines Gewerbeobjekt (Geschaeftshaus mit Wohnungen) bleibt beim eigenen Zweig. */
    const _gewEh = (ref.gewerbe && _num(ref.gewerbe.wfl_gewerbe)) ? ref.gewerbe : null;
    const _wghWo = (_gewEh && !(istGewerbe(ref.property_type) || !!ref.gewerbe_art)
      && Array.isArray(_gewEh.wohnungen) && _gewEh.wohnungen.length) ? _gewEh.wohnungen : null;
    const _wflJe = _wghWo ? (_num(_gewEh.wfl_wohnen) || Math.max(0, (_wflIst || 0) - _gewEh.wfl_gewerbe)) : _wflIst;
    const _ehR = _wghWo
      ? ((_band && _refQm > 0 && _wflJe > 0) ? _wghWo : null)
      : ((Array.isArray(ref.einheiten_miete) && ref.einheiten_miete.length >= 2 && !_gewEh
        && _band && _refQm > 0 && _wflIst > 0) ? ref.einheiten_miete : null);
    const _je = _ehR ? (function () {
      const r2 = (x) => Math.round(x * 100) / 100;
      const sum = _ehR.reduce((a, e) => a + (Number(e.wfl) || 0), 0);
      if (!(sum > 0)) return null;
      const f = _wflJe / sum;
      const zeilen = _ehR.map((e) => {
        const fl = r2(Number(e.wfl) * f);
        /* v2600 · E2/E3 · Vertragsangaben der Wohnung reisen mit (Restlaufzeit, Leerstandsabzug) */
        const vt = { mv_art: e.mv_art || null, befristet_bis: e.mv_befristet_bis || null,
                     /* v3140 · N114 · Wartefrist und Kappungs-Anrechnung je Wohnung */
                     letzte_erhoehung: e.mv_letzte_erhoehung || null, letzte_erhoehung_betrag: Number(e.mv_letzte_erhoehung_betrag) > 0 ? Number(e.mv_letzte_erhoehung_betrag) : null,
                     kuendigungsverzicht_bis: e.mv_kuendigungsverzicht_bis || null,
                     abw_jahre: Number(e.mv_abw_jahre) > 0 ? Number(e.mv_abw_jahre) : null };
        /* v3343 · je Wohnung ihre EIGENE Vergleichsmiete (Mietspiegel-Zelle nach Wohnungsgroesse) und ihr Band */
        const vW = _band && _band.je_wohnung ? vergleichsmieteWohnung(_vglK, Number(e.wfl)) : null;
        const bW = vW ? bandWohnung(vW) : null;
        let bandE = bW ? Object.assign({}, _band, { anker_qm: bW.anker_qm, unten_qm: bW.unten_qm, oben_qm: bW.oben_qm, spanne: bW.spanne }) : _band;
        const refE = bW ? bW.anker_qm : _refQm;
        /* v5622 · Modelltoleranz je Wohnung: ihre eigenen Grenzen statt Spanne/± 20 % */
        if (_mEbene === 'wohnung' && bandE) {
          const gW = _mGrenzen(refE, bW ? bW.spanne : (_band && _band.spanne));
          if (gW) bandE = Object.assign({}, bandE, { unten_qm: gW.unten, oben_qm: gW.oben });
        }
        if (e.leer || !(Number(e.ist_monat) > 0)) {
          return { nr: e.nr, wfl: fl, ist_qm: null, qm: r2(refE), herkunft: 'leer_marktueblich', jahr: Math.round(refE * fl * 12),
                   band: bW ? { anker_qm: bW.anker_qm, unten_qm: bandE.unten_qm, oben_qm: bandE.oben_qm, spanne_unten: (bW.spanne && bW.spanne.unten) || null, spanne_oben: (bW.spanne && bW.spanne.oben) || null } : null,
                   leer_abzug: e.leer_abzug === true || e.leer_abzug === 'true' || e.leer_abzug === 1,
                   leer_monate: Number(e.leer_monate) > 0 ? Number(e.leer_monate) : null,
                   herrichtung_eur: Number(e.herrichtung_eur) > 0 ? Number(e.herrichtung_eur) : null };
        }
        const iq = r2(Number(e.ist_monat) / Number(e.wfl));
        const r = mieteNachBand(iq, bandE, refE);
        /* v2541 · im Band die VERTRAGSMIETE selbst (× Flaechenfaktor), nicht die auf Cent
           gerundeten €/m² hochgerechnet - Westerfeld: 799 € / 97,5 m² = 8,1949 -> 8,19 ergab
           9.582 statt 9.588 €/Jahr je Wohnung (Pruefbericht 20.10.2026). Ausserhalb: Anker × Flaeche. */
        const istJ = Math.round(Number(e.ist_monat) * 12 * f);
        const jahr = r.fuehrt ? istJ : Math.round(r.qm * fl * 12);
        return Object.assign({ nr: e.nr, wfl: fl, ist_qm: iq, qm: r2(r.qm), jahr, ist_jahr: istJ,
                 differenz_jahr: istJ - jahr, herkunft: herkunftNachBand(r),
                 band: bW ? { anker_qm: bW.anker_qm, unten_qm: bandE.unten_qm, oben_qm: bandE.oben_qm, spanne_unten: (bW.spanne && bW.spanne.unten) || null, spanne_oben: (bW.spanne && bW.spanne.oben) || null } : null }, vt);
      });
      const v = zeilen.filter((z) => z.herkunft !== 'leer_marktueblich'), l = zeilen.filter((z) => z.herkunft === 'leer_marktueblich');
      const wflV = r2(v.reduce((a, z) => a + z.wfl, 0)), jV = v.reduce((a, z) => a + z.jahr, 0);
      return { zeilen, flaeche_umgelegt: Math.abs(f - 1) > 0.005, wfl_vermietet: wflV, jahr_vermietet: jV,
               qm_vermietet: wflV > 0 ? r2(jV / 12 / wflV) : null,
               wfl_leer: r2(l.reduce((a, z) => a + z.wfl, 0)), jahr_leer: l.reduce((a, z) => a + z.jahr, 0),
               n_vermietet: v.length, n_leer: l.length,
               angepasst: v.filter((z) => z.herkunft !== 'ist_im_band'), wgh: !!_wghWo };
    })() : null;
    /* v5620 · Modelltoleranz ueber das ganze Objekt (siehe oben bei _mTolPct). Die Pruefung je
       Wohnung bleibt die Regel, wenn das Modell keine Toleranz und keine Pruefebene nennt. */
    let _modellRoh = null;
    if (_je && _mTolPct != null && _mEbene === 'objekt' && !_je.wgh) {
      const r2m = (x) => Math.round(x * 100) / 100;
      const v = _je.zeilen.filter((z) => z.herkunft !== 'leer_marktueblich');
      const marktJ = (z) => Math.round((z.band && z.band.anker_qm > 0 ? z.band.anker_qm : _refQm) * z.wfl * 12);
      const istS = v.reduce((a, z) => a + (z.ist_jahr || 0), 0);
      const mktS = v.reduce((a, z) => a + marktJ(z), 0);
      const abw = mktS > 0 ? (istS / mktS - 1) * 100 : null;
      /* v5622 · Grenzen des ganzen Hauses = Summe der Grenzen je Wohnung (Anker ± pct oder Spanne ± pct) */
      const gz = v.map((z) => _mGrenzen(z.band && z.band.anker_qm > 0 ? z.band.anker_qm : _refQm,
        (z.band && z.band.spanne_unten) ? { unten: z.band.spanne_unten, oben: z.band.spanne_oben } : (_band && _band.spanne)));
      const grenzOk = gz.every((g) => g);
      const untenS = grenzOk ? v.reduce((a, z, i) => a + gz[i].unten * z.wfl * 12, 0) : null;
      const obenS = grenzOk ? v.reduce((a, z, i) => a + gz[i].oben * z.wfl * 12, 0) : null;
      const innerhalb = grenzOk && istS >= untenS && istS <= obenS && !(_mArt === 'anker' && Math.abs(abw) >= _mTolPct);
      _modellRoh = { toleranz_pct: _mTolPct, art: grenzOk ? gz[0].art : _mArt, ebene: 'objekt', ist_jahr: istS, markt_jahr: mktS,
                     grenzen_jahr: grenzOk ? { unten: Math.round(untenS), oben: Math.round(obenS) } : null,
                     abw_pct: abw != null ? Math.round(abw * 10) / 10 : null, innerhalb,
                     wortlaut: _mAns.rohertrag || _mAns.miete || _mAns.mietdefinition || null, beleg: _mAns.rohertrag_pruefebene_beleg || null };
      if (!grenzOk) _modellRoh = null;   /* Grenzen nicht bestimmbar: Pruefung je Wohnung wie bisher */
      else v.forEach((z) => {
        z.herkunft_je_wohnung = z.herkunft;
        if (innerhalb) { z.jahr = z.ist_jahr; z.qm = z.ist_qm; z.differenz_jahr = 0; z.herkunft = 'ist_im_band'; }
        else {
          /* v5622b · rohertrag_ausserhalb 'bandgrenze' (Bochum, GMB 2026 S. 80): ausserhalb der Toleranz die
             Bandgrenze statt der Marktmiete - Ist des Hauses auf [unten, oben] gekappt, je Wohnung anteilig. */
          if (_mAns.rohertrag_ausserhalb === 'bandgrenze' && istS > 0) {
            const ziel = Math.min(Math.max(istS, untenS), obenS);
            z.jahr = Math.round(z.ist_jahr * ziel / istS); z.qm = r2m(z.wfl > 0 ? z.jahr / 12 / z.wfl : z.ist_qm);
          } else { z.jahr = marktJ(z); z.qm = r2m(z.band && z.band.anker_qm > 0 ? z.band.anker_qm : _refQm); }
          z.differenz_jahr = z.ist_jahr - z.jahr;
          z.herkunft = z.differenz_jahr > 0 ? 'ueber_band' : (z.differenz_jahr < 0 ? 'unter_band' : 'ist_im_band');
        }
      });
      const wflV = r2m(v.reduce((a, z) => a + z.wfl, 0)), jV = v.reduce((a, z) => a + z.jahr, 0);
      if (_modellRoh) {
      _je.jahr_vermietet = jV; _je.qm_vermietet = wflV > 0 ? r2m(jV / 12 / wflV) : null;
      _je.angepasst = v.filter((z) => z.herkunft !== 'ist_im_band');
      _je.modell = _modellRoh;
      }
    }
    const mieteQm = _je && _je.qm_vermietet ? _je.qm_vermietet : _mnb.qm;
    const _ankEt = _anker ? _anker.etikett : 'Vergleichsmiete';
    const mieteQuelle = (_je && _modellRoh)
      ? (_modellRoh.innerhalb
        ? 'Ist-Miete, nach dem Modell des Gutachterausschusses marktüblich (Abweichung über das ganze Objekt ' + String(_modellRoh.abw_pct).replace('.', ',') + ' %, Rahmen ' + _mText() + ', § 10 und § 31 Abs. 2 ImmoWertV)'
        : 'marktübliche Miete je Wohnung (' + _ankEt + '), weil die Ist-Miete über das ganze Objekt ' + String(_modellRoh.abw_pct).replace('.', ',') + ' % abweicht und außerhalb des Rahmens liegt: ' + _mText() + '. Die Abweichung je Wohnung ist ein besonderes objektspezifisches Merkmal')
      : _je
      ? ('Ist-Miete je Wohnung, soweit im Band der Marktüblichkeit (§ 31 Abs. 2 ImmoWertV); außerhalb des Bandes die ' + _ankEt
        + (_je.n_leer ? ', leere Wohnungen ebenso' : ''))
      : ((_istFuehrt ? ((!_band && _msEnde) ? 'Ist-Miete, ungeprüft (Mietspiegel endet, kein Vergleichswert für das Band)' : 'Ist-Miete (marktüblich, § 31 Abs. 2 ImmoWertV)')
      : (_kante != null ? _ankEt + ' (Ist-Miete außerhalb des Bandes)' : _ankEt))
      /* v2520 · bei Leerstand gilt die Zahl nur fuer die vermietete Flaeche */
      + (_ls ? ' auf der vermieteten Fläche; leere Fläche mit der ' + _ankEt : ''));
    /* v2600 · E2 · die Abweichungen ausserhalb des Bandes, je Mietverhaeltnis (fuer den boG nach dem Kern) */
    const _bogPosten = _je
      ? _je.zeilen.filter((z) => z.herkunft === 'ueber_band' || z.herkunft === 'unter_band')
      : ((_istQm != null && _band && !_istFuehrt && _kante != null)
        ? [{ nr: null, differenz_jahr: _ls
              ? Math.round(_ls.ist_monat_vermietet * 12 - _refQm * _ls.wfl_vermietet * 12)
              : Math.round(_num(ref.monthly_net_rent) * 12 - _refQm * _wflIst * 12),
             ist_jahr: _ls ? Math.round(_ls.ist_monat_vermietet * 12) : Math.round(_num(ref.monthly_net_rent) * 12),   /* v2993 · fuer den § 558-Pfad */
             befristet_bis: ref.mv_befristet_bis || null, kuendigungsverzicht_bis: ref.mv_kuendigungsverzicht_bis || null,
             abw_jahre: Number(ref.mv_abw_jahre) > 0 ? Number(ref.mv_abw_jahre) : null,
             /* v3140 · N114 */
             mv_art: ref.mv_art || null, letzte_erhoehung: ref.mv_letzte_erhoehung || null,
             letzte_erhoehung_betrag: Number(ref.mv_letzte_erhoehung_betrag) > 0 ? Number(ref.mv_letzte_erhoehung_betrag) : null }]
        : []);
    /* v2600 · E3 · Leerstand: Mietausfall bis zur Vermietung + Herrichtung, je leerer Wohnung,
       nur wenn ausdruecklich gewaehlt (voreingestellt aus; Marcel 21.10.: voll vermietet). */
    const _leerPosten = _je ? _je.zeilen.filter((z) => z.herkunft === 'leer_marktueblich' && z.leer_abzug
      && (z.leer_monate > 0 || z.herrichtung_eur > 0)) : [];
    if (_band) {
      _band.ist_qm = _istQm; _band.lage = _istLage;
      /* v2540 · geprueft je Wohnung: welche Wohnung an welche Kante (Bericht/PDF nennen sie) */
      if (_je) _band.je_wohnung = { n_vermietet: _je.n_vermietet,
        angepasst: _je.angepasst.map((z) => ({ nr: z.nr, ist_qm: z.ist_qm, qm: z.qm, herkunft: z.herkunft })) };
      out.miete_band = _band;
      if (_modellRoh) out.miete_modell = _modellRoh;   /* v5620 · Modelltoleranz des Ausschusses */
    }
    const _dq = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
    const _bandText = _band ? ('Band der Marktüblichkeit ' + _dq(_band.unten_qm) + ' bis ' + _dq(_band.oben_qm) + ' €/m² ('
      + _band.anker_etikett + ' ' + _dq(_band.anker_qm) + ' €/m² ± ' + _band.band_pct + ' %)') : '';
    const _dqJ = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
    if (_je) {
      /* v2540 · je Wohnung: welche Wohnung an welche Kante, in einem Satz */
      out.notes.push('Die Ist-Mieten sind je Wohnung gegen das Band der Marktüblichkeit ('
        + (_band.je_wohnung
          ? 'je Wohnung um ihre eigene Vergleichsmiete nach Wohnungsgröße, ' + _band.anker_etikett + ', Spanne mindestens ± ' + _band.band_pct + ' %; mittlere Wohnung '
            + _dqJ(_band.unten_qm) + ' bis ' + _dqJ(_band.oben_qm) + ' €/m² um ' + _dqJ(_band.anker_qm) + ' €/m²'
          : _dqJ(_band.unten_qm) + ' bis ' + _dqJ(_band.oben_qm) + ' €/m², ' + _band.anker_etikett + ' ' + _dqJ(_band.anker_qm) + ' €/m² ± ' + _band.band_pct + ' %')
        + ') geprüft (ImmoWertA 31.2: je Mietverhältnis). '
        + (_je.angepasst.length
          ? ((_je.angepasst.length > 2 && _je.angepasst.every((z) => z.herkunft === _je.angepasst[0].herkunft && z.qm === _je.angepasst[0].qm))
              ? _je.angepasst.length + ' Wohnungen ' + (_je.angepasst[0].herkunft === 'ueber_band' ? 'über' : 'unter') + ' dem Band ('
                + _je.angepasst.map((z) => _dqJ(z.ist_qm)).join(', ') + ' €/m²), angesetzt ' + _dqJ(_je.angepasst[0].qm) + ' €/m²'
              : _je.angepasst.map((z) => z.nr + ' ' + _dqJ(z.ist_qm) + ' €/m² ' + (z.herkunft === 'ueber_band' ? 'über' : 'unter')
              + ' dem Band, angesetzt ' + _dqJ(z.qm) + ' €/m²').join('; '))
            + '. Angesetzt ist dort die marktüblich erzielbare Miete (ImmoWertA zu § 31); die Abweichung ist ein besonderes objektspezifisches Grundstücksmerkmal (§ 8 Abs. 3 ImmoWertV) und steht unten beziffert.'
          : 'Alle vermieteten Wohnungen liegen im Band; der Ertragswert rechnet mit ihren Ist-Mieten.'));
    } else if (_istQm != null && _band) {
      out.notes.push(_istFuehrt
        ? ('Die Ist-Miete (' + _dq(_istQm) + ' €/m²) liegt im ' + _bandText + ' und gilt als marktüblich '
          + '(§ 31 Abs. 2 ImmoWertV); der Ertragswert rechnet mit ihr.')
        : ('Die Ist-Miete (' + _dq(_istQm) + ' €/m²) liegt ' + (_istLage === 'ueber' ? 'über' : 'unter') + ' dem '
          + _bandText + '. Der Ertragswert rechnet mit der marktüblich erzielbaren Miete (' + _dq(_refQm) + ' €/m², ImmoWertA zu § 31). Der '
          + (_istLage === 'ueber' ? 'Mehr' : 'Minder') + 'ertrag ist ein besonderes objektspezifisches Grundstücksmerkmal '
          + '(§ 8 Abs. 3 ImmoWertV) und steht unten beziffert.'));
    }
    if (_ls) {
      out.notes.push('Leerstand: Die Ist-Miete (' + _dq(_ls.ist_monat_vermietet) + ' €/Monat) bezieht sich auf die vermietete Fläche von '
        + _dq(_ls.wfl_vermietet) + ' m²' + (_ls.n_vermietet ? ' (' + _ls.n_vermietet + ' Wohnung' + (_ls.n_vermietet === 1 ? '' : 'en') + ')' : '')
        + ' und ist dort gegen das Band geprüft. Die leere Fläche von ' + _dq(_ls.wfl_leer) + ' m²'
        + (_ls.n_leer ? ' (' + _ls.n_leer + ' Wohnung' + (_ls.n_leer === 1 ? '' : 'en') + ')' : '')
        + ' geht mit der marktüblichen Miete von ' + _dq(_ls.leer_qm) + ' €/m² in den Rohertrag ein (§ 31 Abs. 2 ImmoWertV, '
        + 'ImmoWertA 31.4: bei vorübergehendem Leerstand die marktüblich erzielbaren Erträge).'
        /* v2540 · recherchiert 20.10.2026: Mietausfall bis zur Wiedervermietung und
           Herrichtungskosten stehen nicht in ImmoWertV/ImmoWertA, sie sind
           Fachpraxis unter § 8 Abs. 3 - ohne Angabe keine Zahl, aber benannt */
        + ' Der Mietausfall bis zur Wiedervermietung und Kosten der Herrichtung sind als besonderes objektspezifisches '
        + 'Grundstücksmerkmal (§ 8 Abs. 3 ImmoWertV) zu würdigen; ohne Angabe sind sie nicht angesetzt (je leerer Wohnung wählbar).'
        + (_ls.flaeche_umgelegt ? ' Die Flächen der Einheiten sind auf die Wohnfläche des Objekts umgelegt.' : ''));
    }
    /* v1207-WMIE-2 · DER WIDERSPRUCH GEHOERT BENANNT, NICHT VERSTECKT.
     *
     * Marcel las im eigenen Bericht "4,89 EUR/m2" neben dem Ertragswert und
     * fragte, warum damit gerechnet werde, wo die Spanne bis zehn Euro reiche.
     * Gemessen im gespeicherten Bericht: es wird NICHT damit gerechnet.
     *   cross_check.ertragswert.miete_quelle = "Angebotsmieten"
     *   modellversion = "immowertv2021"  (nicht agvga_nrw_2016)
     *   Rohertrag 9.204 EUR / 12 / 100 m2 = 7,67 EUR/m2
     * Die 4,89 stehen als amtlicher VERGLEICHSWERT daneben — und weil die
     * Mietpreisuebersicht ihre eigene Ableitungskette mit Gleichheitszeichen
     * zeigt ("= marktueblich erzielbare Miete  4,89"), sieht der Vergleichswert
     * aus wie ein Rechenschritt. Ein Leser kann das nicht auseinanderhalten.
     *
     * Also: die beiden Zahlen nebeneinanderstellen, die Abweichung beziffern
     * und sagen, WARUM die eine fuehrt. Modellkonform (Paragraf 10 ImmoWertV)
     * waere die amtliche Miete nur, wenn auch der Liegenschaftszins aus
     * derselben Quelle stammt — genau das prueft `_amtFuehrt` oben.
     *
     * Der Vergleich entsteht NUR, wenn es wirklich zwei Zahlen gibt. Kein
     * amtlicher Wert, keine angesetzte Miete, oder beide gleich: null, und
     * das Dokument sagt nichts dazu. Wo die Quelle endet, endet die Rechnung. */
    const _amtQm = (p.amtliche_miete && p.amtliche_miete.verfuegbar)
      ? _num(p.amtliche_miete.miete_qm) : null;
    const _q25 = rent ? _num(rent.q25_per_sqm) : null;
    const _q75 = rent ? _num(rent.q75_per_sqm) : null;
    const mieteVergleich = (mieteQm != null && _amtQm != null
        && Math.abs(_amtQm - mieteQm) >= 0.01) ? {
      angesetzt_qm: mieteQm,
      angesetzt_quelle: mieteQuelle,
      amtlich_qm: _amtQm,
      /* Bezugsgroesse ist die ANGESETZTE Miete: "die amtliche liegt X % darunter". */
      abweichung_pct: Math.round((_amtQm - mieteQm) / mieteQm * 1000) / 10,
      spanne_q25: _q25, spanne_q75: _q75,
      ausserhalb_spanne: (_q25 != null && _q75 != null)
        ? (_amtQm < _q25 ? 'unterhalb' : (_amtQm > _q75 ? 'oberhalb' : null)) : null,
      amtlich_fuehrt: _amtFuehrt,
    } : null;
    /* v1047 · `p` steht jetzt am Anfang der Funktion. */
    /* v1072-WERT-1 · KEINE ERTRAGSWERT-ZAHL OHNE ERFASSTE MIETE.
     *
     * Gemessen an Loehner Str. 278: keine Miete eingegeben, kein Kaufpreis,
     * und trotzdem stand ein Ertragswert von 530.000 EUR im Bericht — die
     * groesste der drei Zahlen, neben einem fuehrenden Sachwert von
     * 337.713 EUR. Der Rohertrag stammte vollstaendig aus Portalangeboten
     * fuer WOHNUNGEN, hochgerechnet auf 233 m2 Haus.
     *
     * Das Verkehrswertgutachten zu demselben Objekt sagt es klar: unter
     * "Das Ertragswertverfahren § 27ff." steht die Definition und dann
     * "Ein stuetzendes Wertermittlungsverfahren wurde nicht angewandt."
     * Fuer ein selbstgenutztes Zweifamilienhaus rechnet ein
     * Sachverstaendiger keinen Ertragswert.
     *
     * v1071 hat die Mietquelle nur gekennzeichnet. Das reicht nicht: wer
     * drei Zahlen nebeneinander sieht, liest die groesste. Bei Ein- und
     * Zweifamilienhaeusern ohne erfasste Miete erscheint deshalb KEINE
     * Zahl mehr — der Rechenweg bleibt, mit Begruendung.
     *
     * Bei Mehrfamilienhaeusern und Wohnungen bleibt es beim Portalwert:
     * dort IST der Ertrag preisbildend, und § 31 Abs. 2 verlangt ohnehin
     * die marktueblich erzielbare statt der Ist-Miete. */
    /* v1072 · _pt ist in dieser Funktion bereits vergeben (Sachwertzweig) —
     * node --check in apply.sh hat die Kollision gefangen. */
    const _ptEw = String(ref.property_type || '').toLowerCase();
    const _eigennutz = /efh|zfh|dhh|^rh$|reihen|doppel|einfamilien|zweifamilien|haus/.test(_ptEw)
      && !/mfh|mehrfamilien/.test(_ptEw);
    const _mieteErfasst = _num(ref.monthly_net_rent) > 0 || !!_amtFuehrt;
    const _ertragUnterdruecken = _eigennutz && !_mieteErfasst;

    /* ── v2210 · GEWERBE GETRENNT (§ 31 Abs. 2, Anlage 3 ImmoWertV) ────────
       Bis hier: Rohertrag = Wohnmiete/m2 x GESAMTE Flaeche x 12 - das
       Ladenlokal bekam den Wohnmietansatz, und `gewerbe_jahr` setzte kein
       Aufrufer. Jetzt aus den MFH-Einheiten (DealPilotObjectMapper.gewerbeAus):
       Wohnmiete nur auf den Wohnteil, Gewerbe mit marktueblicher Miete, sonst
       mit der Ist-Miete (gekennzeichnet, indikativ). Leerstehendes Gewerbe
       OHNE Marktmiete: kein Ertrag bestimmbar -> kein Ertragswert. */
    const _gew = (ref.gewerbe && _num(ref.gewerbe.wfl_gewerbe)) ? ref.gewerbe : null;
    const wflWohnen = _gew
      ? (_num(_gew.wfl_wohnen) || Math.max(0, (wfl || 0) - _gew.wfl_gewerbe))
      : wfl;
    let _gewJahr = null, _gewHerkunft = null, _gewBand = null;
    if (_gew) {
      /* v2790 · Punkt 1: mit marktueblicher Miete je Einheit gilt das Band ±20 % je Einheit */
      if (_num(_gew.markt_jahr)) { _gewBand = gewerbeNachBand(_gew); _gewJahr = _gewBand.ansatz_jahr || _gew.markt_jahr; _gewHerkunft = 'marktueblich'; }
      else if (!_gew.leer_ohne_markt && _num(_gew.ist_jahr)) { _gewJahr = _gew.ist_jahr; _gewHerkunft = 'ist_ungeprueft'; }
    }
    /* v2241 · Ist das GANZE Objekt gewerblich (Buero, Geschaeftshaus, Hotel,
       Gewerbe), rechnet unten ein eigener Zweig — nie die Wohnmiete auf die
       Nutzflaeche. Hier stand bis v2240 fuer jedes Gewerbeobjekt ohne
       MFH-Einheiten: Angebotsmiete WOHNEN x gesamte Flaeche x 12. */
    const _gewObjekt = istGewerbe(ref.property_type) || !!ref.gewerbe_art;
    /* v2790 · Punkt 6: Gewerbe ohne Nutzungsart -> kein Ertragswert (Grund + Nachfrage) */
    const _gewOhneNutzung = !!_gew && !!(_num(_gew.ohne_nutzung_qm) || !Object.keys(_gew.flaechen || {}).length);
    const _gewNachfrageText = _gewOhneNutzung ? gewerbeNutzungNachfrage(_gew) : null;
    if (!_gewObjekt && _gewOhneNutzung && _gewJahr != null) {
      out.notes.push('Ertragswert entfällt: ' + _gewNachfrageText);
    }
    const _gewSperre = !_gewObjekt && !!_gew && (_gewJahr == null || _gewOhneNutzung);
    if (_gewSperre && _gewJahr == null) {
      out.notes.push('Ertragswert entfällt: Das Objekt hat ' + _gew.n_gewerbe + ' Gewerbeeinheit(en) mit '
        + Math.round(_gew.wfl_gewerbe) + ' m², aber für '
        + (_gew.leer_ohne_markt ? 'leerstehende Einheiten' : 'diese Einheiten')
        + ' liegt weder eine marktübliche Miete noch eine Ist-Miete vor (§ 31 Abs. 2 ImmoWertV). '
        + 'Im MFH-Konfigurator je Gewerbeeinheit die marktübliche Miete (€/m²) eintragen.');
    }

    /* v2595 · Leerstand ohne Vergleichsmiete (Begruendung unten am Ertragswert) */
    const _leerAngabe = !_gew && ((ref.leerstand && typeof ref.leerstand === 'object'
        && _num(ref.leerstand.wfl_leer) && _num(ref.leerstand.wfl_vermietet))
      || (Array.isArray(ref.einheiten_miete) && ref.einheiten_miete.some((e) => e && (e.leer || !(Number(e.ist_monat) > 0)))
        && ref.einheiten_miete.some((e) => e && !e.leer && Number(e.ist_monat) > 0)));
    const _leerOhneMarkt = !_gewObjekt && !_gewSperre && !!_leerAngabe && !(_refQm > 0);
    /* v2556 · Rechnet der Ertragswert nicht, sagt die Notiz WAS fehlt - bis hier
       hiess es nur „eine Pflichtangabe fehlt" (Bismarckstr., 21.10.2026). */
    if (!_gewObjekt && !_gewSperre && !_leerOhneMarkt) {   /* v2595: dort steht der genauere Grund */
      const _fehlt = [];
      if (!wfl) _fehlt.push('Wohnfläche');
      if (!(wflWohnen > 0)) _fehlt.push('Wohnfläche Wohnen');
      if (!mieteQm) _fehlt.push('Miete je m² (weder Ist-Miete noch Vergleichs- oder Angebotsmiete)');
      if (rnd == null) _fehlt.push('Restnutzungsdauer (Baujahr bzw. Modernisierung)');
      if (_fehlt.length) out.notes.push('Ertragswert nicht gerechnet: es fehlt ' + _fehlt.join(', ') + '.');
    }

    /* ══ v2595 · LEERSTAND OHNE JEDE VERGLEICHSMIETE: KEIN ERTRAGSWERT ═════
       Gutachterpruefung 21.10.2026 (Pruefstrecke B4b): ohne Angebots- und ohne
       amtliche Miete griff die Leerstandsregel v2520 nicht (sie braucht die
       Vergleichsmiete fuer die leere Flaeche), und der Kern teilte die Ist-Miete
       der vermieteten Wohnungen durch die GANZE Wohnflaeche - Demo-MFH 4,72 statt
       5,99 €/m², die leere Wohnung trug 0 €, und der Ertragswert erschien als
       „Ist-Miete (marktueblich)". § 31 Abs. 2 verlangt fuer die leere Flaeche die
       marktueblich erzielbare Miete; ohne sie ist der Rohertrag nicht bestimmbar.
       Kein Verfahren rechnet halb: der Ertragswert entfaellt, der Grund steht da. */
    if (_leerOhneMarkt) {
      const _nL = ref.leerstand && ref.leerstand.n_leer ? Number(ref.leerstand.n_leer) : null;
      out.notes.push('Ertragswert entfällt: ' + (_nL ? _nL + ' Wohnung' + (_nL === 1 ? ' steht' : 'en stehen') : 'Ein Teil der Wohnfläche steht')
        + ' leer, und für diesen Ort liegt weder eine Angebotsmiete noch eine amtliche Vergleichsmiete vor. '
        + 'Die leere Fläche geht nach § 31 Abs. 2 ImmoWertV mit der marktüblich erzielbaren Miete in den Rohertrag ein — '
        + 'ohne sie ist der Rohertrag nicht bestimmbar. Die Ist-Miete der vermieteten Wohnungen auf die ganze Fläche zu verteilen, '
        + 'würde den Wert zu niedrig ausweisen. Für die leeren Wohnungen die marktübliche Miete (€/m²) im MFH-Konfigurator eintragen, '
        + 'dann rechnet der Ertragswert.');
      out.ertragswert = { available: false, grund_code: 'leerstand_ohne_vergleichsmiete',
        grund: 'Leerstand ohne Vergleichsmiete — die leere Fläche ist nicht bewertbar, der Ertragswert entfällt (§ 31 Abs. 2 ImmoWertV).' };
    }

    /* v5910 · Lage laut Mietspiegel fehlt (Frankfurt: Lage 1 bis 10 je Adresse, kein Eintrag im Lage-Verzeichnis und keine eigene
       Angabe): kein Mittelwert, der Bericht sagt es und nennt den Weg. Die Miete kommt dann aus der nächsten Stufe der Rangfolge. */
    { const _lf = (_vglK && !_vglHaus && p.lzs_stufe !== 'D') ? mietspiegelLageHinweis(_vglK) : null;
      if (_lf) { out.mietspiegel_lage_fehlt = _lf; out.notes.push(_lf); } }
    /* D10 · Befund 1 · Mietspiegel endet und keine erlaubte Quelle (amtlich, Angebot, Ist-Miete): kein halber Ertragswert */
    if (_msEnde) out.mietspiegel_ende = _msEnde;
    if (_msEnde && !mieteQm && !_gewObjekt && !(out.ertragswert && (out.ertragswert.available || out.ertragswert.grund_code))) {
      out.notes.push('Ertragswert entfällt: ' + _msEnde + ' Weder eine amtliche Übersicht noch Angebotsmieten oder eine Ist-Miete liegen vor, '
        + 'deshalb ist der Rohertrag nicht bestimmbar (§ 31 Abs. 2 ImmoWertV). Eine Näherung wird am Ende des Mietspiegels bewusst nicht eingesetzt.');
      out.ertragswert = { available: false, grund_code: 'mietspiegel_ende',
        grund: 'Mietspiegel endet vor dieser Wohnung, keine andere gemessene Miete. Der Ertragswert entfällt.', mietspiegel_ende: _msEnde };
    }

    if (!_gewObjekt && wfl && mieteQm && rnd != null && !_gewSperre && wflWohnen > 0 && !_leerOhneMarkt) {
      /* v1059-WMIET-6 · v2210: nur der Wohnteil */
      /* v2520 · bei Leerstand: vermietete Flaeche x gewaehlte Miete (Band) +
         leere Flaeche x Vergleichsmiete. Ohne Leerstandsangabe wie bisher. */
      /* v2540 · je Wohnung: dieselbe Form, die Zeilen der Wohnungen dabei */
      const _aufteilung = _je ? {
        wfl_vermietet: _je.wfl_vermietet, qm_vermietet: _je.qm_vermietet, jahr_vermietet: _je.jahr_vermietet,
        wfl_leer: _je.wfl_leer, qm_leer: Math.round(_refQm * 100) / 100, jahr_leer: _je.jahr_leer,
        n_vermietet: _je.n_vermietet, n_leer: _je.n_leer, herkunft_vermietet: 'je_wohnung',
        einheiten: _je.zeilen, flaeche_umgelegt: _je.flaeche_umgelegt,
      } : _ls ? {
        wfl_vermietet: _ls.wfl_vermietet, qm_vermietet: mieteQm,
        jahr_vermietet: Math.round(mieteQm * _ls.wfl_vermietet * 12),
        wfl_leer: _ls.wfl_leer, qm_leer: _ls.leer_qm,
        jahr_leer: Math.round(_ls.leer_qm * _ls.wfl_leer * 12),
        n_vermietet: _ls.n_vermietet, n_leer: _ls.n_leer,
        herkunft_vermietet: _istFuehrt ? 'ist_im_band' : (_istLage === 'ueber' ? 'ueber_band' : 'unter_band'),
      } : null;
      const rohertrag = _aufteilung ? (_aufteilung.jahr_vermietet + _aufteilung.jahr_leer)
        : Math.round(mieteQm * wflWohnen * 12);
      const lzsPct = _num(p.lzs_pct) != null ? Number(p.lzs_pct) : LIEGENSCHAFTSZINS * 100;
      /* ── v1198 · „unvollstaendig" ist eine ENTSCHEIDUNG, kein Fehlen ──────
         Hier stand:

             const bwErgebnis = (p.bodenwert && p.bodenwert.vollstaendig)
               ? p.bodenwert
               : { vollstaendig: bodenwert != null, wert: bodenwert, ... };

         `p.bodenwert` kommt aus `ErtragswertService.bodenwert()`. Dort setzt
         der v1026-Schutz bei einer Eigentumswohnung OHNE Miteigentumsanteil
         ausdruecklich `wert = null` und `vollstaendig = false` und legt einen
         Hinweis dazu — mit der Begruendung „Lieber gar kein Bodenwert als ein
         zehnfach zu hoher."

         Der Rueckfall oben las dieses `vollstaendig: false` aber als „liegt
         nicht vor" und setzte an seine Stelle `bodenwert` aus Zeile 75 —
         `plot * brw`, also GENAU den vollen Grundstueckswert, den der Schutz
         gerade verworfen hatte. Und er meldete ihn als `vollstaendig: true`.

         GEMESSEN am 02.09.2026, Bericht 78, ETW 100 m2, MEA fehlte,
         Grundstueck 950 m2 zu 90 EUR/m2:

             = Reinertrag                                3.767 EUR
             - Bodenwertverzinsung (85.500 EUR x 2,2 %) -1.881 EUR   <- halber Reinertrag
             = Gebaeudereinertrag                        1.886 EUR
             = Gebaeudeertragswert                      25.216 EUR
             + Bodenwert                                85.500 EUR   <- volles Grundstueck
             = vorlaeufiger Ertragswert                110.716 EUR

         Derselbe Bericht fuehrte daneben `cross_check.bodenwert.wert = null`
         mit dem Hinweis, der Bodenwert bleibe „hier aussen vor". Zwei
         Rechnungen derselben Groesse in einem Bericht, und der Ertragswert
         nahm die ungeschuetzte.

         JETZT: liegt `p.bodenwert` ueberhaupt vor, gilt es — auch und gerade
         dann, wenn es „nichts" sagt. Der Rueckfall greift nur noch, wenn gar
         kein geprueftes Ergebnis existiert (kein `_wertParams`).
         `ErtragswertService` faengt das sauber ab: `hatBw` wird false, und es
         rechnet das vereinfachte Ertragswertverfahren ohne Bodenwerttrennung
         samt Warnung — der Weg, den FIX-OHNEBW dort ausdruecklich vorsieht. */
      const bwErgebnis = p.bodenwert
        ? p.bodenwert
        : { vollstaendig: bodenwert != null, wert: bodenwert,
            quelle: { brw_sqm: brw, herkunft: brw ? ErtragswertService.brwHerkunft(landValue) : 'manuell' } };   /* v2390 */

      const ein = {
        objektart: ref.property_type, baujahr: buildYear, baustatus: ref.baustatus || 'bestand',
        hausart: ref.property_subtype || null,   /* D6 · F-G · RH mit 3 Einheiten: Wohnungszahl nach der Hausart, wie Kuerzel aus der Marktbericht-App */
        /* v2210: Wohnflaeche und Einheiten nur des WOHNteils - Verwaltung je
           Wohnung und Instandhaltung je m2 Wohnflaeche gelten nur dort. */
        wohnflaeche_qm: wflWohnen,
        anzahl_we: _gew ? (_num(_gew.n_wohnen) || Math.max(1, (_num(ref.units) || 1) - _gew.n_gewerbe)) : (_num(ref.units) || 1),
        stichtag_jahr: nowYear,
        miete_markt_jahr: rohertrag,
        gewerbe_jahr: _gewJahr,
        gewerbe_herkunft: _gewHerkunft,
        gewerbe_ist_jahr: _gew ? _num(_gew.ist_jahr) : null,
        gewerbe_flaechen: _gew ? _gew.flaechen : null,
        gewerbe_ohne_nutzung_qm: _gew ? _num(_gew.ohne_nutzung_qm) : null,
        miete_markt_qm: mieteQm, miete_quelle: mieteQuelle,   /* v1059-WMIET-7 */
        miete_aufteilung: _aufteilung,   /* v2520 · vermietet/leer im Rechenweg */
        miete_modell_ist: !!(_modellRoh && _modellRoh.innerhalb),   /* v5620 · Beschriftung der Rohertragszeile */
        /* v1048-WSPL-1 · Vorher nur ref.garages — die Aussenstellplaetze
         * fielen unter den Tisch. Das PDF meldete "1 Stellpl." bei einem
         * Objekt mit einer Garage UND zwei Aussenplaetzen. */
        stellplatz_anz: (_num(ref.garages) || 0) + (_num(ref.outdoor_parking) || 0),
        garagen_anz: _num(ref.garages) || 0,
        aussen_anz: _num(ref.outdoor_parking) || 0,
        stellplatz_miete_monat: _num(p.stellplatz_miete_monat),
        /* Nach welchem Modell der Zinssatz abgeleitet wurde. */
        modellversion: p.modellversion || null,
        /* v1052-WA2-1 · rnd_jahre wird BEWUSST nicht gesetzt, wenn
         * Modernisierungspunkte vorliegen: der Ertragswertdienst betritt
         * den Anlage-2-Zweig nur, wenn keine Restnutzungsdauer vorgegeben
         * ist (`if (!R)`). Mit vorgegebener Dauer blieb es bei der
         * Schaetzung, obwohl die Punkte durchgereicht wurden — der Wert
         * kam an und wurde trotzdem nicht benutzt. */
        /* v2541 · ohne Punkte die RND nach Anlage 2 mit 0 Punkten (rndEinheitlich) statt der
           linearen Schaetzung `rnd` - gemessen: Herkunft sagte 18 J. (Anlage 2), gerechnet wurde 16 */
        rnd_jahre: (_num(ref.mod_punkte) != null ? null : (function () { try { const r = _rndEinheitlich(GND_JAHRE); return Number(r) > 0 ? Number(r) : rnd; } catch (e) { return rnd; } })()),
        /* v1057-WSON-7 */
        sonstige_jahr: _num(ref.sonstige_jahr),
        zusatz_jahr: _num(ref.zusatz_ertrag_jahr),   /* v2382 · Stellplatz/Garage aus `ze`, IM Rohertrag */
        zusatz_aufgeteilt: ref.zusatz_aufgeteilt === true, zusatz_stellplatz_jahr: _num(ref.zusatz_stellplatz_jahr),   /* v3670 */
        zusatz_kueche_jahr: _num(ref.zusatz_kueche_jahr), zusatz_sonst_jahr: _num(ref.zusatz_sonst_jahr),
        sonstige_dauer_jahre: _num(ref.sonstige_dauer_jahre),
        mod_punkte: _num(ref.mod_punkte),
        /* v1052-WA2-2 · Kernsanierung nur, wenn die Punkte sie auch tragen.
         * Anlage 2 versteht darunter einen Zustand, der NAHEZU EINEM NEUEN
         * GEBAEUDE entspricht, und erlaubt dafuer 90 statt 70 Prozent der
         * Gesamtnutzungsdauer. Gemessen am Testobjekt: das Wort allein hob
         * die Restnutzungsdauer von 49,6 auf 72 Jahre und den Ertragswert
         * um rund dreissig Prozent — bei 14 von 20 Punkten und ohne
         * Aussenwanddaemmung. Ein Auswahlfeld darf das nicht koennen. */
        kernsaniert: /kernsaniert/i.test(String(ref.modernization || ''))
          && (_num(ref.mod_punkte) || 0) >= 18,
        sanierungsjahr: _num(ref.modernization_year) || _num(ref.reconstruction_year) || null,
        lzs_pct: lzsPct, lzs_quelle: p.lzs_quelle || 'pauschal', lzs_stufe: p.lzs_stufe || null,
        /* v3009 · W3 · objektspezifisch angepasster Zins (§ 33): lzs_pct IST schon der angepasste;
           die Anpassung reist mit, damit der Rechenweg beide Zeilen zeigt. Nur bei Registerzins (A/B/C). */
        lzs_anpassung: (p.lzs_anpassung && p.lzs_aus_register && /^[ABC]$/.test(String(p.lzs_stufe || ''))
          && Math.abs(Number(p.lzs_anpassung.zins_pct) - lzsPct) < 1e-9) ? p.lzs_anpassung : null,
        /* v2390 · Ebene in Klartext fuer die Belastbarkeit (C ist nicht „marktabgeleitet") */
        lzs_herkunft: p.lzs_zins_herkunft
          ? { ebene: p.lzs_zins_herkunft.ebene, etikett: p.lzs_zins_herkunft.etikett } : null,
        /* v1083b-WSTU-7 · DAS FEHLENDE GLIED. Der Orchestrator setzt
         * lzs_herabgestuft seit v1050 — der CrossCheckService reichte es nie
         * durch. Der Ertragswert bekam also nur DASS der Wert auf B steht,
         * nie WARUM, und der Abzugstext blieb zwangslaeufig der pauschale.
         * Nach der Variable suchen, die angeblich gefuellt ist. */
        lzs_herabgestuft: !!p.lzs_herabgestuft,
        /* v2600 · Stufe N hat zwei Wege (v2611): Formel oder DealPilot-Landesmittel - der Abzugstext nennt den richtigen */
        lzs_n_etikett: p.lzs_stufe === 'N' ? nEtikett(p) : null,
        lzs_streuung_pp: p.lzs_streuung_pp != null ? p.lzs_streuung_pp : null,
        lzs_massstab: p.lzs_massstab || null,
        /* === v1338d - `_num` VERWIRFT JEDE NEGATIVE ZAHL ===============
           `const _num = (v) => Number.isFinite(n) && n > 0 ? n : null` - der
           Helfer heisst 'Zahl' und bedeutet 'Zahl groesser null'. Fuer
           Flaechen und Mieten ist das richtig. Fuer `bog_eur` ist es toedlich:
           besondere objektspezifische Grundstuecksmerkmale sind fast immer
           ein ABZUG, also negativ. `_num(-18000)` gab null.

           GEMESSEN am Bericht 116 (12.09.2026): `bog_eur: -18000` stand im
           ref, kam durch den ganzen Orchestrator bis hierher - und wurde in
           dieser einen Zeile stillschweigend zu null. Die Ertragswert-Staffel
           endete beim vorlaeufigen Ertragswert, ohne ein Wort dazu.

           Das Feld gibt es seit WPDF12; es hat also NIE funktioniert, ausser
           bei einem Zuschlag. Aufgefallen ist es erst, als v1338 ein
           Eingabefeld dafuer bekam - vorher konnte es niemand fuellen. */
        bog_eur: (function () {
          const n = Number(p.bog_eur);
          return Number.isFinite(n) && n !== 0 ? n : null;
        })(),
        bog_grund: p.bog_grund || null,
        /* v2854 · Herkunft des boG fuer die Stufen im Potenzial-Lauf: nur ein Abzug,
           der aus den Sanierungskosten des Objekts stammt (Mapper bomAus, bom_quelle
           'sanierungskosten', oder sein Wortlaut), gilt dort als durch Massnahmen
           behebbar - nie eine eigene bOM-Angabe (Wegerecht, Altlast …). */
        bog_quelle: (function () {
          const n = Number(p.bog_eur);
          if (!(Number.isFinite(n) && n < 0)) return null;
          const ausRef = !!(ref && ref.bom_quelle === 'sanierungskosten' && Number(ref.bom_eur) === n);
          const ausGrund = /^Sanierungs-\/Instandsetzungskosten laut Objekt/.test(String(p.bog_grund || ''));
          return (ausRef || ausGrund) ? 'sanierungskosten' : null;
        })(),
      };
      /* v1048-WMOD-3 */
      const _hatModell = ['agvga_nrw_2016'].indexOf(String(p.modellversion || '')) >= 0;
      /* v1049-WBWK-3 · Hat der Ausschuss seine eigene Quote veroeffentlicht,
       * ist sie der genaueste Ansatz — genauer als jeder Modellwert, weil
       * sie aus denselben Kauffaellen stammt wie der Zinssatz. */
      /* v2210 · Eine Wohn-Quote auf Gewerbe ist nicht modellkonform: mit
         Gewerbe gilt Anlage 3 je Nutzung (normiert), weder Ausschuss-Quote
         des Wohnzweigs noch die 23-%-Pauschale. */
      const _quote = _gew ? null : _num(p.bwk_quote_pct);
      if (_gew) {
        const _g = Math.round(_gewJahr / (rohertrag + _gewJahr) * 1000) / 10;
        out.gewerbeanteil_pct = _g;
        out.notes.push('Gemischte Nutzung: Gewerbe ' + String(_g).replace('.', ',') + ' % des Rohertrags ('
          + Math.round(_gewJahr).toLocaleString('de-DE') + ' € von '
          + Math.round(rohertrag + _gewJahr).toLocaleString('de-DE') + ' €). Wohnen und Gewerbe sind getrennt angesetzt, '
          + 'die Bewirtschaftung nach Anlage 3 je Nutzung.'
          + (_gewHerkunft === 'ist_ungeprueft'
            ? ' Gewerbemiete = Ist-Miete, nicht auf Marktüblichkeit geprüft (§ 31 Abs. 2 ImmoWertV) — der Ertragswert ist deshalb indikativ.'
            : gewerbeBandText(_gewBand))
          + lzsMischText(p.lzs_zweig, !!p.lzs_aus_register));
        out.gewerbe_band = _gewBand;   /* v2790 */
      }
      if (_quote > 0) {
        ein.bwk_modus = 'manuell';
        /* v1061-WBWK-1 · Die Quote gehoert auf den GESAMTEN Rohertrag.
         * `rohertrag` enthaelt hier nur die Wohnung; die Stellplaetze kommen
         * erst im Ertragswertdienst dazu. Der Bericht wies deshalb '27 %'
         * aus und rechnete 23,1 % — 729 EUR zu wenig Kosten und ueber den
         * Barwertfaktor rund 22.000 EUR zu viel Ertragswert.
         *
         * Der Ausschuss rechnet mit dem normierten Kaufpreis, der 'typische
         * Nebengebaeude wie Garagen' enthaelt — Stellplaetze gehoeren also
         * in die Bezugsgroesse. */
        /* v2382 · `ze` (Stellplatz/Garage etc.) ersetzt die Stueckrechnung - beides waere doppelt. */
        /* v3670 · dieselbe Regel wie im Ertragswertdienst (lib/zusatz_einnahmen.js stellplatzErtrag) */
        const _spEinnahme = stellplatzErtrag({ stellplatz_anz: (_num(ref.garages) || 0) + (_num(ref.outdoor_parking) || 0),
          stellplatz_miete_monat: _num(p.stellplatz_miete_monat), zusatz_jahr: _num(ref.zusatz_ertrag_jahr),
          zusatz_aufgeteilt: ref.zusatz_aufgeteilt === true, zusatz_stellplatz_jahr: _num(ref.zusatz_stellplatz_jahr) }).jahr;
        ein.bwk_gesamt_jahr = Math.round((rohertrag + _spEinnahme) * _quote / 100);
        ein.bwk_bezugsgroesse_jahr = Math.round(rohertrag + _spEinnahme);
        ein.bwk_quote_herkunft = p.bwk_quote_quelle || null;
        ein.bwk_quote_pct = _quote;   /* v1052-WBWK-2 */
        out.notes.push('Bewirtschaftungskosten mit der Quote von '
          + String(_quote).replace('.', ',') + ' % gerechnet'
          + (p.bwk_quote_quelle ? ' — Quelle: ' + p.bwk_quote_quelle : '')
          + '. Sie stammt aus denselben Kauffällen wie der Liegenschaftszinssatz '
          + 'und ist damit der modellkonformste verfügbare Ansatz.');
      } else
      if (!_hatModell && p.bwk_modus !== 'normiert' && !_gew) {
        ein.bwk_modus = 'manuell';
        ein.bwk_gesamt_jahr = Math.round(rohertrag * BWK_QUOTE);
      } else {
        ein.bwk_modus = 'normiert';
        /* v3005 · W6 · TOTER PFAD, OFFEN DOKUMENTIERT (gemessen 27.10.2026):
           - `instandhaltung_ruecklage_jahr` und `leerstand_pct` liefert der Orchestrator
             (ReportOrchestrator ~Z. 1496), hier werden sie BEWUSST NICHT an `ein` gegeben:
             eine WEG-Ruecklage ist keine Instandhaltung nach Anlage 3, und Leerstand wird im
             Ertragswert nicht abgezogen (Marcel 21.10.2026: Bewertung am voll vermieteten
             Objekt; Mietausfallwagnis nach Anlage 3/Modell). Ausserdem kaeme `leerstand`
             aus dem Objekt-Mapper als OBJEKT (leerstandAus), nicht als Prozentsatz.
           - Die drei eigenen Saetze unten stehen nicht in der ref-Liste des Orchestrators
             (~Z. 235-313) - ueber /api kommen sie heute nie an; erreichbar nur bei direktem
             Aufruf von compute(). Kommt der Weg, beschriftet der Kern sie als
             „eigene Angabe“ und warnt bei amtlichem Zins (§ 10 Abs. 1), v3005. */
        ein.bwk_verwaltung_je_we = _num(p.bwk_verwaltung_je_we);
        ein.bwk_instandhaltung_je_qm = _num(p.bwk_instandhaltung_je_qm);
        ein.bwk_mietausfall_pct = _num(p.bwk_mietausfall_pct);
        ein.bwk_betrieb_nul_jahr = _num(p.bwk_betrieb_nul_jahr);
      }

      /* ══ v2390 · DIE GND DES ZINSSATZ-MODELLS ══════════════════════════
         Der Ertragswert nahm die Gesamtnutzungsdauer immer nach Anlage 1
         (`gnd(objektart)` im Kern) - die GND des Registersatzes, dessen Zins
         er nutzt, kam nie an (GAA lieferte `modell` statt `modellansaetze`,
         der Orchestrator reichte nichts durch). § 10 ImmoWertV: der Zins gilt
         nur im Modell, aus dem er abgeleitet wurde.
         Wie beim Sachwert seit v1338 wird die Restnutzungsdauer im RICHTIGEN
         Rahmen NEU abgeleitet (Anlage 2 aus Baujahr und Punkten, sonst die
         Schaetzung im selben Rahmen) - keine fertige Zahl umgerechnet. Mit
         Punkten leitet der Kern selbst ab (rnd_jahre bleibt null). */
      const _gndLzs = _num(p.lzs_gnd_jahre);
      let _gndEwQuelle = 'anlage1_immowertv';
      if (_gndLzs) {
        ein.gnd_jahre = _gndLzs;
        _gndEwQuelle = 'modell_liegenschaftszins';
        if (ein.rnd_jahre != null) {
          try {
            const _eL = rndEinheitlich(ref, _gndLzs);
            if (_eL && Number(_eL.rnd) > 0) ein.rnd_jahre = Number(_eL.rnd);
          } catch (e) { /* bleibt bei der Schaetzung des Berichts */ }
        }
      }

      let kern = ErtragswertService.ertragswert(ein, bwErgebnis);
      /* ══ v2600 · E2/E3 · DIE ABWEICHUNG ALS boG, NACH DEM ERSTEN KERNLAUF ══════
         Zins und Restnutzungsdauer des Barwerts sind die des Kerns (der verwendete
         Liegenschaftszins). Angesetzt wird nur, was eine Restlaufzeit hat (E2) bzw. was
         je leerer Wohnung ausdruecklich gewaehlt ist (E3); dann rechnet der Kern ein
         zweites Mal mit den boG-Zeilen nach dem vorlaeufigen Ertragswert.
         Prompt-Regel 5 (nie doppelt): traegt das Objekt schon einen eigenen boG mit
         Mietbezug (bog_grund), wird die Mietabweichung NICHT zusaetzlich angesetzt. */
      let _mietBog = null, _leerBog = null, _bogDoppelt = false, _vorBog = false;
      /* v2770 · Gewerbe je Mietverhaeltnis (gewerbeMietPosten), nur bei marktueblicher Gewerbemiete */
      const _gewPosten = (_gew && _gewHerkunft === 'marktueblich') ? gewerbeMietPosten(_gew) : [];   /* v2790: nur ausserhalb des Bandes */
      /* v2800 · im WGH Wohnungs- UND Gewerbeposten (je Einheit genau einmal: Wohnungen aus _je,
         Gewerbe aus gewerbeNachBand). Bis v2799: mit Gewerbe NUR die Gewerbeposten. */
      const _wohnPosten = _gew ? (_je ? _bogPosten : []) : _bogPosten;
      const _postenAlle = _wohnPosten.map((x) => Object.assign({}, x, { nutzung: 'wohnen' }))
        .concat(_gewPosten.map((x) => Object.assign({}, x, { nutzung: 'gewerbe' })));
      if (kern.vollstaendig && kern.wert != null && (!_gew || _postenAlle.length || _je)) {
        const _lzsK = kern.lzs ? kern.lzs.pct : lzsPct;
        const _rndK = kern.nutzungsdauer ? kern.nutzungsdauer.rnd : null;
        _bogDoppelt = !!(ein.bog_eur && /miet|leerst|herricht|overrent|underrent|mehrertrag|minderertrag/i.test(String(ein.bog_grund || '')));
        if (_postenAlle.length) _mietBog = mietabweichungBog(_postenAlle, _lzsK, _rndK, _wst.datum,   /* v3010 · zum Stichtag */
          { kappung: kappungFuer(ref.ags, ref.kappung_pct, _wst.datum) });   /* v2993 · § 558 BGB */
        /* v2800 · Wortlaut je Art: nur Gewerbe -> „Gewerbeeinheit", gemischt -> beide */
        if (_mietBog && _gew) {
          _mietBog.gewerbe = !_wohnPosten.length;
          _mietBog.gemischt = !!(_wohnPosten.length && _gewPosten.length);
        }
        if (_leerPosten.length) {
          const z = _leerPosten.map((x) => ({ nr: x.nr, monate: x.leer_monate || 0,
            mietausfall_eur: Math.round((x.jahr / 12) * (x.leer_monate || 0)), herrichtung_eur: Math.round(x.herrichtung_eur || 0) }));
          _leerBog = { zeilen: z, summe_eur: z.reduce((a, x) => a + x.mietausfall_eur + x.herrichtung_eur, 0),
                       hinweis: 'Mietausfall bis zur Vermietung (Miete × Monate, nicht abgezinst) und Herrichtungskosten, je gewählter leerer Wohnung' };
        }
        const _nLeer = _je ? _je.n_leer : (_ls ? (_ls.n_leer || 1) : 0);
        const _bp = [];
        if (!_bogDoppelt && _mietBog && _mietBog.n_angesetzt && _mietBog.angesetzt_eur) {
          _bp.push({ pos: 'besonderes objektspezifisches Merkmal: Mietabweichung' + (_mietBog.gemischt ? ' Wohnungen und Gewerbe' : (_mietBog.gewerbe ? ' Gewerbe' : (_gew ? ' Wohnungen' : ''))), wert: _mietBog.angesetzt_eur,
            detail: 'Reinertragsdifferenz je Jahr (Bewirtschaftungskosten gleich): ' + _mietBog.zeilen.filter((x) => x.angesetzt && x.barwert_eur).map((x) => (x.nr ? x.nr + ': ' : '')
              + (x.jahre_quelle === 'bgb558'
                /* v2993 · Pfad nach § 558 BGB: die Differenz schrumpft mit jeder Anhebung - kein einzelner Barwertfaktor */
                /* v3140 · N114 · als „Mindermiete bis zur rechtlich zulaessigen Anpassung" mit der ersten Anhebung */
                ? 'Mindermiete bis zur rechtlich zulässigen Anpassung: −' + Math.abs(x.differenz_jahr).toLocaleString('de-DE') + ' €/Jahr anfangs, abnehmend mit jeder Anhebung nach § 558 BGB (Kappung ' + x.pfad558.kappung_pct + ' %'
                  + (x.pfad558.erste_anhebung ? ', erste ab ' + x.pfad558.erste_anhebung.slice(5, 7) + '/' + x.pfad558.erste_anhebung.slice(0, 4) + (x.pfad558.vorsichtig36 ? ' (vorsichtige Annahme 36 Monate)' : '') : '') + '), '
                  + String(x.jahre).replace('.', ',') + ' J. bis zur marktüblichen Miete, Barwert ' + Math.round(x.barwert_eur).toLocaleString('de-DE') + ' €'
                : (x.differenz_jahr > 0 ? '+' : '−') + Math.abs(x.differenz_jahr).toLocaleString('de-DE') + ' €/Jahr × Barwertfaktor '
                  + String(x.jahre).replace('.', ',') + ' J. (' + (x.jahre_quelle === 'eingabe' ? 'eigene Angabe' : x.jahre_quelle === 'befristung' ? 'Befristung' : 'Kündigungsverzicht') + ')')).join('; ') });
        }
        if (!_bogDoppelt && _leerBog && _leerBog.summe_eur > 0) {
          _bp.push({ pos: 'besonderes objektspezifisches Merkmal: Leerstand (Mietausfall, Herrichtung)', wert: -_leerBog.summe_eur,
            detail: _leerBog.zeilen.map((x) => (x.nr ? x.nr + ': ' : '') + (x.monate ? x.monate + ' Monate Mietausfall ' + x.mietausfall_eur.toLocaleString('de-DE') + ' €' : '')
              + (x.herrichtung_eur ? (x.monate ? ' + ' : '') + 'Herrichtung ' + x.herrichtung_eur.toLocaleString('de-DE') + ' €' : '')).join('; ') });
        }
        _vorBog = !_bogDoppelt && (!!(_mietBog && _mietBog.n_offen) || (_nLeer > (_leerBog ? _leerBog.zeilen.length : 0)));
        if (_bp.length || _vorBog) {
          ein.bog_posten = _bp.length ? _bp : null;
          ein.vorlaeufig_vor_bog = _vorBog;
          kern = ErtragswertService.ertragswert(ein, bwErgebnis);
        }
      }
      out.ertragswert_kern = kern;
      /* v2430 · Die Eingabe des Kerns reist NICHT AUFZAEHLBAR mit: sie geht in
         keinen Bericht und kein JSON, steht aber dem Nur-Wert-Lauf (POST /potenzial)
         zur Verfuegung. Dort rechnet derselbe Kern mit getauschter Miete und RND -
         keine zweite Aufbereitung derselben Eingabe. */
      try {
        Object.defineProperty(out, '_ertragswertEingabe', { enumerable: false, configurable: true, writable: true,
          value: { ein: Object.assign({}, ein), bodenwert: bwErgebnis, wohnflaeche_wohnen: wflWohnen,
                   miete_qm: mieteQm, miete_quelle: mieteQuelle || null, gnd_quelle: _gndEwQuelle,
                   /* v2488 · Band und Vergleichsmiete fuer die Bestandsbasis je Wohnung */
                   miete_band: _band || null, markt_qm: _refQm > 0 ? _refQm : null,
                   /* v3343 · Kontext der Vergleichsmiete je Wohnung (nur, wenn der Anker aus ihm kommt) und die Bremse fuer das Zielbild */
                   vgl_kontext: (_band && _band.je_wohnung) ? _vglK : null, bremse: _vglK ? _vglK.bremse : null,
                   /* v2520 · der Bestand trennt vermietete und leere Flaeche */
                   miete_aufteilung: _aufteilung,
                   /* v3150 · die Mietabweichung je Wohnung (Bestand) - die Stufe Mieterhoehung ersetzt nur die Zeilen der Wohnungen, die sie neu rechnet */
                   miet_bog: _mietBog || null, kappung: (function () { try { return kappungFuer(ref.ags, ref.kappung_pct, _wst.datum); } catch (e) { return null; } })(),
                   stichtag: _wst && _wst.datum instanceof Date ? _wst.datum.toISOString().slice(0, 10) : null } });
      } catch (e) { /* nur Zusatz */ }

      if (kern.vollstaendig && kern.wert != null && _ertragUnterdruecken) {
        /* v1072-WERT-2 · Der Rechenweg bleibt, die Zahl nicht. */
        out.ertragswert = {
          available: false,
          unterdrueckt: true,
          grund: 'keine_miete_erfasst',
          staffel: kern.staffel,
          miete_quelle: mieteQuelle,
          hinweis: 'Für dieses Objekt ist keine Miete erfasst. Ein- und '
            + 'Zweifamilienhäuser werden in der Regel nicht unter '
            + 'Renditegesichtspunkten gehandelt (§ 6 Abs. 1 ImmoWertV); ein '
            + 'Ertragswert aus abgeleiteten Angebotsmieten wäre eine Aussage über '
            + 'etwas, das nicht erhoben wurde. Der Rechenweg ist unten dargestellt, '
            + 'ein Wert wird nicht ausgewiesen. Wird eine Miete eingetragen, '
            + 'erscheint er.',
        };
        kern.warnungen.forEach((w) => { if (out.notes.indexOf(w) < 0) out.notes.push(w); });
      } else if (kern.vollstaendig && kern.wert != null) {
        const hol = (t) => { const r = kern.staffel.find((s) => s.pos.indexOf(t) >= 0); return r ? r.wert : null; };
        /* ══ v2595 · MODELLPRUEFUNG DES VERWENDETEN ZINSSATZES (lib/modellpruefung.js) ══
           Nach der Zinswahl und dem Kern: Ø Miete, Ø RND und Ø Objektgroesse des Satzes
           gegen das, was dieser Ertragswert TATSAECHLICH ansetzt - die Miete als Wohn-
           Rohertrag / 12 / Wohnflaeche Wohnen (bei Leerstand und je Wohnung also der
           Mittelwert ueber alle Flaechen), die RND des Kerns, die Wohnflaeche des Objekts.
           Der Wert bleibt; Belastbarkeit, miete_modellkonform und der Hinweis folgen. */
        const _mp = pruefeModell(p.lzs_modellansaetze || null, {
          miete_qm: wflWohnen > 0 ? Math.round(rohertrag / 12 / wflWohnen * 100) / 100 : null,
          rnd_jahre: kern.nutzungsdauer ? kern.nutzungsdauer.rnd : rnd,
          flaeche_qm: wfl,
        }, { ausschuss: p.lzs_ausschuss || null, berichtsjahr: p.lzs_berichtsjahr || null, zweig: p.lzs_zweig || null,
             amtliche_miete_fuehrt: !!_amtFuehrt });
        const _mk = mieteModellkonform(_mp);
        kern.belastbarkeit = ErtragswertService.belastbarkeitMitModell(kern.belastbarkeit, _mp);
        out.ertragswert = {
          available: true,
          rohertrag_pa_eur: hol('= Rohertrag'),
          bwk_pa_eur: Math.abs(hol('Bewirtschaftungskosten') || 0),
          reinertrag_pa_eur: hol('= Reinertrag'),
          liegenschaftszins_pct: kern.lzs ? kern.lzs.pct : lzsPct,
          liegenschaftszins_stufe: kern.lzs ? kern.lzs.stufe : null,
          /* v2381 · Rueckfall: der Ausschuss fuehrt einen Satz, er liess sich aber nicht
             objektgenau zuordnen oder gilt hier nicht - das ist nie „amtlich". */
          liegenschaftszins_rueckfall: !!(p.lzs_rueckfrage && !p.lzs_aus_register),
          liegenschaftszins_ausserhalb_geltung: !!(p.lzs_rueckfrage && p.lzs_rueckfrage.grund === 'ausserhalb_geltung'),
          /* v1050-WSTR-2 · Ohne diese vier Zeilen bleibt die Spanne im PDF
           * leer — die Kaskade kennt sie, die Karte sah sie nie. */
          streuung_pct: _num(p.lzs_streuung_pct),
          liegenschaftszins_min: _num(p.lzs_min),
          liegenschaftszins_max: _num(p.lzs_max),
          liegenschaftszins_herabgestuft: !!p.lzs_herabgestuft,
          liegenschaftszins_quelle: kern.lzs ? kern.lzs.quelle : null,
          /* v1099-WQL · DER WEG ZUR QUELLE GEHOERT AN DEN WERT.
           *
           * Marcels Vorgabe: der Kunde soll sehen, wer die Zahl fuehrt und
           * wo er sie selbst holen kann - auch und GERADE dann, wenn wir
           * keine liefern. Ein Bericht, der "kein Wert hinterlegt" sagt und
           * den Nutzer damit allein laesst, ist schlechter als einer, der
           * den zustaendigen Ausschuss beim Namen nennt.
           *
           * WertParameterService haengt das Feld an jede Antwort; hier geht
           * es nur weiter. */
          /* v2390 · `kern.lzs` fuehrt kein quelle_link (ErtragswertService
             setzt nur pct/quelle/stufe) - das Feld war deshalb IMMER null,
             und der Link im PDF-Zinskasten erschien nie. */
          liegenschaftszins_quelle_link: p.lzs_quelle_link || (kern.lzs ? (kern.lzs.quelle_link || null) : null),
          /* v1107-WNACH - derselbe Grund wie beim Sachwertfaktor. */
          liegenschaftszins_quellenvermerk: kern.lzs ? (kern.lzs.quellenvermerk || kern.lzs.quelle || null) : null,
          liegenschaftszins_lizenz: kern.lzs ? (kern.lzs.lizenz || null) : null,
          liegenschaftszins_quelle_url: kern.lzs ? (kern.lzs.quelle_url || null) : null,

          /* v1071-WMIE-1 · mieteQuelle wird seit v1059 bestimmt und war
           * nirgends sichtbar. Bei Loehner Strasse 278 war KEINE Miete
           * erfasst — der Rohertrag von 27.065 EUR stammt vollstaendig aus
           * Portalangeboten fuer Wohnungen, angewandt auf ein 233-m2-Haus,
           * und ergab einen Ertragswert von 496.000 EUR neben einem
           * fuehrenden Sachwert von 287.433 EUR. Wer drei Zahlen sieht, muss
           * erkennen koennen, welche auf Angaben beruht. */
          miete_quelle: mieteQuelle,
          miete_erfasst: !!(p && p.ist_miete_erfasst),
          /* v2595 · bis v2594 „modellkonform", sobald die Ist-Miete im Band lag (oder die
             Mietpreisuebersicht fuehrte). Das Band prueft die Marktueblichkeit, nicht ob der
             Zins zu dieser Miete passt. Jetzt: true nur, wenn die Modellpruefung „im_modell"
             ergibt; false mit Grund; null, wenn der Satz keine Ø Miete fuehrt. */
          /* v2595 · Herkunft der Miete als Code (Pilot-Tafel, Ursachen der Differenz):
             je_wohnung | ist_im_band | ueber_band | unter_band | amtlich | satz_mittel | angebot
             v2600 · `vergleich` ist die Stufe des Ankers (amtlich | satz_mittel | angebot) */
          miete_herkunft: (function () {
            const z = _je ? _je.zeilen : null;
            const n = (h) => (z ? z.filter((x) => x.herkunft === h).length : 0);
            const code = _je ? 'je_wohnung' : _istFuehrt ? 'ist_im_band'
              : (_kante != null ? (_istLage === 'ueber' ? 'ueber_band' : 'unter_band') : (_anker ? _anker.stufe : 'angebot'));
            return { code, vergleich: _anker ? _anker.stufe : null, vergleich_etikett: _anker ? _anker.etikett : null,
                     vergleich_qm: _refQm > 0 ? Math.round(_refQm * 100) / 100 : null,
                     n_band: n('ist_im_band'), n_oben: n('ueber_band'), n_unten: n('unter_band'),
                     n_leer: _je ? n('leer_marktueblich') : (_ls ? (_ls.n_leer || null) : 0),
                     wfl_leer: _je ? _je.wfl_leer : (_ls ? _ls.wfl_leer : null),
                     angesetzt_qm: wflWohnen > 0 ? Math.round(rohertrag / 12 / wflWohnen * 100) / 100 : null };
          })(),
          /* v2600 · E1 · Stufe der Miete (amtlich / Ø Miete des Satzes / Angebotsmiete) */
          miete_stufe: _anker ? { code: _anker.stufe, etikett: _anker.etikett, quelle: _anker.quelle, qm: _anker.qm,
            band_pct: MIETBAND.pct, band_art: MIETBAND.art, amtlich_nicht_fuehrend: _anker.amtlich_nicht_fuehrend || null,
            groessenklasse_hinweis: _anker.groessenklasse_hinweis || null,
            mietspiegel_ende: _anker.mietspiegel_ende ? ('Mietspiegel endet: ' + _anker.mietspiegel_ende + ' Ertragswert mit ' + _anker.etikett + '.') : null } : null,
          /* v2600 · E2/E3 · boG aus Mietabweichung und Leerstand; vorlaeufig, wo nicht beziffert */
          miete_bog: _mietBog,
          leerstand_bog: _leerBog,
          bog_doppelt_vermieden: _bogDoppelt,
          vorlaeufig_vor_bog: _vorBog,
          bezeichnung: _vorBog ? 'vorläufiger Ertragswert vor besonderen objektspezifischen Grundstücksmerkmalen' : 'Ertragswert',
          vorlaeufiger_ertragswert_eur: (function () { const z = kern.staffel.find((s) => /^= vorläufiger Ertragswert/.test(s.pos)); return z ? z.wert : null; })(),
          miete_modellkonform: _mk.wert,
          miete_modellkonform_grund: _mk.grund,
          modellpruefung: _mp,
          miete_ist_qm: _istQm, miete_vergleich_qm: _refQm != null ? Math.round(_refQm * 100) / 100 : null,
          miete_band: _band || null,   /* v2382 · beide Vergleichswerte und das Band */
          miete_aufteilung: _aufteilung,   /* v2520 · vermietete/leere Flaeche */
          /* v1207-WMIE-2 · die angesetzte Miete war nirgends als Zahl sichtbar,
           * nur als Quellenname. Ohne sie kann das Dokument den Vergleich mit
           * dem amtlichen Wert nicht ausschreiben, ohne ihn neu herzuleiten —
           * und Zahlen, die an zwei Stellen entstehen, laufen auseinander. */
          miete_qm: mieteQm,
          miete_vergleich: mieteVergleich,
          /* v1063-WOD-8 · dritte Station der Kette */
          liegenschaftszins_einordnung: p.lzs_einordnung || null,
          restnutzungsdauer_jahre: kern.nutzungsdauer ? kern.nutzungsdauer.rnd : rnd,
          gesamtnutzungsdauer_jahre: kern.nutzungsdauer ? kern.nutzungsdauer.gnd : null,   /* v2382 */
          /* v2390 · woher die GND des Ertragswerts kommt */
          gnd_quelle: _gndEwQuelle,
          gnd_hinweis: _gndLzs
            ? 'Gesamtnutzungsdauer ' + _gndLzs + ' Jahre aus dem Modell des Liegenschaftszinssatzes'
              + (p.lzs_ausschuss ? ' (' + p.lzs_ausschuss + ')' : '') + ' — die Restnutzungsdauer '
              + 'ist in diesem Rahmen neu abgeleitet (§ 10 ImmoWertV).'
            : null,
          /* v2390 · Ebene des Zinses in Klartext, Weg zum oertlichen Satz */
          liegenschaftszins_herkunft: p.lzs_zins_herkunft || null,
          liegenschaftszins_anpassung: (kern.lzs && kern.lzs.anpassung) || null,   /* v3009 · W3 · § 33 */
          /* v2401 · Stufe N: die Formel mit Datenbasis und Rechenweg; bei D der Grund ohne Formel */
          liegenschaftszins_formel: p.lzs_formel || null,
          liegenschaftszins_formel_hinweis: p.lzs_stufe === 'N' ? (p.lzs_hinweis || null) : null,
          liegenschaftszins_n_etikett: p.lzs_stufe === 'N' ? nEtikett(p) : null,   /* v2600 */
          liquidationshinweis: kern.liquidationshinweis || null,   /* v2600 · E10 */
          liegenschaftszins_formel_nicht: p.lzs_formel_nicht || null,
          indikativ_wegen_zins: !!(p.lzs_zins_herkunft && p.lzs_zins_herkunft.unter_a),
          bwk_aus_zinssatz: !!p.bwk_quote_aus_lzs_satz,
          vervielfaeltiger: kern.barwertfaktor,
          bodenwert_eur: bwErgebnis.vollstaendig ? bwErgebnis.wert : null,
          value_eur: kern.wert,
          bodenwert_fehlt: !bwErgebnis.vollstaendig,
          staffel: kern.staffel,
          belastbarkeit: kern.belastbarkeit,
          sensitivitaet: kern.sensitivitaet,
          verfahren: kern.verfahren,
          modellversion: kern.modellversion,
        };
        kern.warnungen.forEach((w) => { if (out.notes.indexOf(w) < 0) out.notes.push(w); });
        kern.hinweise.forEach((h) => { if (out.notes.indexOf(h) < 0) out.notes.push(h); });
        /* v2595 · die Modellpruefung als Satz im Bericht - nur wenn etwas abweicht */
        if (_mp.geprueft && _mp.abweichend.length) out.notes.push('Modellprüfung des Liegenschaftszinses: ' + _mp.text);
        /* v2600 · E2 · die Abweichung in Euro - angesetzt oder als Szenario */
        const _eu = (x) => (x > 0 ? '+' : (x < 0 ? '−' : '')) + Math.abs(Math.round(x)).toLocaleString('de-DE') + ' €';
        if (_bogDoppelt && (_mietBog || _leerBog)) {
          out.notes.push('Die Mietabweichung ist nicht zusätzlich angesetzt: das Objekt führt bereits besondere objektspezifische Merkmale mit Mietbezug („'
            + ein.bog_grund + '"). Eine Abweichung wird nur einmal berücksichtigt.');
        } else if (_mietBog) {
          if (_mietBog.n_angesetzt && _mietBog.angesetzt_eur) {
            out.notes.push('Mietabweichung als besonderes objektspezifisches Grundstücksmerkmal (§ 8 Abs. 3 ImmoWertV): Barwert der Reinertragsdifferenz zwischen Ist-Miete und '
              + 'marktüblichem Ansatz (Bewirtschaftungskosten in beiden gleich, wie Ertragswertrichtlinie Anlage 3 Beispiel 1) über die Restlaufzeit, mit dem Liegenschaftszins ' + String(_mietBog.lzs_pct).replace('.', ',') + ' % (Ertragswertrichtlinie Nr. 11.1): '
              + _eu(_mietBog.angesetzt_eur) + '.');
          }
          /* v2993 · der Pfad nach § 558 BGB sagt seine Annahmen und die Kappungsgrenze */
          const _p558 = _mietBog.zeilen.filter((x) => x.jahre_quelle === 'bgb558' && x.pfad558);
          if (_p558.length) {
            const _p0 = _p558[0].pfad558;
            /* v3140 · N114 · Annahmen je Wohnung (letzte Erhoehung je Vertrag); Fundstelle ImmoWertA 31.(2) b) und c) */
            const _ohneL = _p558.filter((x) => !x.pfad558.wartefrist_geprueft);
            const _mitL = _p558.filter((x) => x.pfad558.wartefrist_geprueft);
            out.notes.push('Mindermiete bis zur rechtlich zulässigen Anpassung (ImmoWertA 31.(2) b) und c), § 8 Abs. 3 ImmoWertV, § 558 BGB): '
              + 'der vorläufige Ertragswert rechnet mit der marktüblichen Miete, die Mindermiete bis dahin geht als Barwert ab (Liegenschaftszins). '
              + (_mitL.length ? _mitL.map((x) => (x.nr ? x.nr + ': ' : '') + x.pfad558.annahmen).join('; ') + '. ' : '')
              + (_ohneL.length ? (_mitL.length ? (_ohneL.map((x) => x.nr).filter(Boolean).join(', ') || 'Übrige') + ': ' : '') + _ohneL[0].pfad558.annahmen + '. ' : '')
              + (_p0.kappung_text || '') + '.'
              + ' Je Wohnung: ' + _p558.map((x) => (x.nr ? x.nr + ' ' : '') + String(x.jahre).replace('.', ',') + ' J., ' + _eu(x.barwert_eur)).join('; ') + '.'
              /* v3150 · N114 Punkt 3: ohne Historie 36 Monate als vorsichtige Annahme, mit Sensitivitaet */
              + (_ohneL.length ? ' Die bisherigen Mieterhöhungen sind nicht eingetragen, die verbleibende Kappungsreserve ist damit nicht belegt. Deshalb ist keine sofortige Erhöhung angesetzt, sondern als vorsichtige Bewertungsannahme die erste Anhebung erst 36 Monate nach dem Stichtag. Die 36 Monate sind keine gesetzliche Wartefrist, sondern der Rückblick der Kappungsgrenze (§ 558 Abs. 3 BGB). Mit Datum und Betrag der letzten Erhöhung (Reiter Objekt, Wohnungen) wird es genau.'
                + (_ohneL.some((x) => x.pfad558.sensitiv) ? ' Sensitivität: ist die Wartefrist heute schon erfüllt (erste Anhebung nach drei Monaten, § 558b BGB), wäre der Abzug um '
                  + _eu(_ohneL.reduce((a, x) => a + ((x.pfad558.sensitiv && x.pfad558.sensitiv.unterschied_eur) || 0), 0)) + ' kleiner.' : '') : '')
              + (_p558.some((x) => x.pfad558.kappung_basis_unbekannt) ? ' Wo der Betrag der letzten Erhöhung fehlt, ist die Kappungsgrenze erst angesetzt, wenn die Erhöhung aus dem Drei-Jahres-Fenster fällt (sicher erreichbar) - mit dem Betrag wird es genauer.' : ''));
          }
          if (_mietBog.n_offen && _mietBog.szenarien) {
            const s0 = _mietBog.szenarien[0], s2 = _mietBog.szenarien[_mietBog.szenarien.length - 1];
            const _ov = _mietBog.zeilen.some((x) => !x.angesetzt && x.art === 'overrent');
            out.notes.push('Die Abweichung der Ist-Miete vom marktüblichen Ansatz (' + _eu(_mietBog.offen_differenz_jahr) + ' im Jahr'
              + (_mietBog.n_offen > 1 ? ', ' + _mietBog.n_offen + ' Mietverhältnisse' : '') + ') ist ohne bekannte Restlaufzeit nicht angesetzt. '
              + 'Je nach Dauer macht sie ' + _eu(s0.barwert_eur) + ' (' + s0.jahre + ' Jahre) bis ' + _eu(s2.barwert_eur) + ' (' + s2.jahre + ' Jahre) aus — '
              + 'Szenarien, keine gesetzliche Annahme. '
              + (_ov ? 'Ein Mehrertrag wird nur mit belegter Vertragslaufzeit (Befristung oder Kündigungsverzicht) angesetzt. ' : '')
              + 'Mit der Restlaufzeit je ' + (_mietBog.gemischt ? 'Wohnung bzw. Gewerbeeinheit' : (_mietBog.gewerbe ? 'Gewerbeeinheit' : 'Wohnung')) + ' (Mietvertrag) wird sie beziffert.');
          }
        }
        if (!_bogDoppelt && _leerBog && _leerBog.summe_eur > 0) {
          out.notes.push('Leerstand als besonderes objektspezifisches Grundstücksmerkmal (gewählt): Mietausfall bis zur Vermietung und Herrichtung '
            + _eu(-_leerBog.summe_eur) + '.');
        }
        if (_vorBog) {
          out.notes.push('Ausgewiesen ist deshalb der vorläufige Ertragswert vor besonderen objektspezifischen Grundstücksmerkmalen'
            + ((_je ? _je.n_leer : 0) > (_leerBog ? _leerBog.zeilen.length : 0)
              ? ' (leere Wohnungen voll vermietet zur marktüblichen Miete, ohne Mietausfall und Herrichtung)' : '') + '.');
        }
        /* ══ v2600 · E4 · VERTRAUENSSPANNE DER DEALPILOT-FORMEL (Stufe N) ══════════
           lzs_naeherung.js fuehrt die P80-Spanne je Objektart (Kreuzvalidierung: 79 % der
           amtlichen Saetze, jeder Ausschuss ohne seine eigenen Werte gelernt). Gelesen
           werden pct_von/pct_bis; fehlen sie, die Halbbreite spanne_p80_pp (dieselbe Rechnung
           wie dort). Fehlt beides, entfaellt die Spanne still. Der Ertragswert an beiden
           Raendern ist derselbe Kern mit getauschtem Zins - der Ausgangswert bleibt. */
        if (p.lzs_stufe === 'N' && kern.lzs) {
          const _f = p.lzs_formel || {};
          const _z = (v) => (v == null || v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null));
          const _pct = kern.lzs.pct;
          let _von = _z(_f.pct_von != null ? _f.pct_von : p.lzs_pct_von), _bis = _z(_f.pct_bis != null ? _f.pct_bis : p.lzs_pct_bis);
          const _hb = _z(_f.spanne_p80_pp);
          if ((_von == null || _bis == null) && _hb > 0) { _von = Math.max(0, Math.round((_pct - _hb) * 100) / 100); _bis = Math.round((_pct + _hb) * 100) / 100; }
          if (_von > 0 && _bis > _von) {
            const kV = ErtragswertService.ertragswert(Object.assign({}, ein, { lzs_pct: _von }), bwErgebnis);
            const kB = ErtragswertService.ertragswert(Object.assign({}, ein, { lzs_pct: _bis }), bwErgebnis);
            if (kV.wert != null && kB.wert != null) {
              const _d1 = (x) => Number(x).toLocaleString('de-DE', { maximumFractionDigits: 1 });
              const _d2 = (x) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
              /* gemessene Deckung (lzs_naeherung spanne_deckung, %), sonst die P80-Bauart: 8 von 10 */
              const _dk = _z(_f.spanne_deckung != null ? _f.spanne_deckung : p.lzs_spanne_deckung);
              const _vz = _dk != null && _dk > 0 && _dk <= 100 ? Math.round(_dk / 10) : 8;
              out.ertragswert.lzs_spanne = {
                pct: _pct, von_pct: _von, bis_pct: _bis, halbbreite_pp: _hb, deckung_pct: _dk, deckung: _vz + ' von 10',
                ertragswert_von_eur: Math.min(kV.wert, kB.wert), ertragswert_bis_eur: Math.max(kV.wert, kB.wert),
                text: 'Liegenschaftszins ' + _d2(_pct) + ' % (' + nEtikett(p) + '), Spanne ' + _d1(_von) + '–' + _d1(_bis)
                  + ' %: bei der Rückrechnung lagen ' + _vz + ' von 10 amtlichen Zinssätzen vergleichbarer Objekte in dieser Spanne. Ertragswert entsprechend '
                  + Math.min(kV.wert, kB.wert).toLocaleString('de-DE') + '–' + Math.max(kV.wert, kB.wert).toLocaleString('de-DE') + ' €.',
              };
              out.notes.push(out.ertragswert.lzs_spanne.text);
            }
          }
        }
        /* v2390 · Zins unter A: Ertragswert insoweit indikativ, und der Weg */
        const _zh = p.lzs_zins_herkunft;
        if (_zh && _zh.unter_a && _zh.ertragswert_hinweis) {
          out.notes.push(_zh.ertragswert_hinweis + (_zh.weg && _zh.weg.text ? ' ' + _zh.weg.text : '')
            + (_zh.weg && _zh.weg.url ? ' Quelle: ' + _zh.weg.url : ''));
        }
        /* v2401 · N nennt seinen Rechenweg; D sagt, warum es keine DealPilot-Formel wurde
           (Ausschuss fuehrt einen Satz oder hat gesperrt, Land gemessen nicht besser, RND ausserhalb). */
        if (p.lzs_stufe === 'N' && p.lzs_hinweis && out.notes.indexOf(p.lzs_hinweis) < 0) out.notes.push(p.lzs_hinweis);
        if (p.lzs_stufe === 'D' && p.lzs_formel_nicht && p.lzs_formel_nicht.hinweis
            && out.notes.indexOf(p.lzs_formel_nicht.hinweis) < 0) out.notes.push(p.lzs_formel_nicht.hinweis);
        if (out.ertragswert.gnd_hinweis) out.notes.push(out.ertragswert.gnd_hinweis);
        /* v2390 · EINE RESTNUTZUNGSDAUER FUER ALLE VERFAHREN - ausser die
           Modelle der beiden Ausschusssaetze verlangen verschiedene GND.
           Dann rechnet jedes Verfahren in SEINEM Modell (§ 10), und der
           Bericht sagt es, statt es zu verstecken. */
        const _gSw = out.sachwert && out.sachwert.available ? Number(out.sachwert.gesamtnutzungsdauer_jahre) : null;
        const _gEw = Number(out.ertragswert.gesamtnutzungsdauer_jahre);
        if (_gSw > 0 && _gEw > 0 && _gSw !== _gEw) {
          out.gnd_abweichung = {
            sachwert_gnd_jahre: _gSw, ertragswert_gnd_jahre: _gEw,
            sachwert_rnd_jahre: out.sachwert.restnutzungsdauer_jahre != null ? out.sachwert.restnutzungsdauer_jahre : null,
            ertragswert_rnd_jahre: out.ertragswert.restnutzungsdauer_jahre,
            sachwert_quelle: out.sachwert.gnd_quelle || null, ertragswert_quelle: _gndEwQuelle,
            hinweis: 'Zwei Gesamtnutzungsdauern: der Sachwert rechnet mit ' + _gSw + ' Jahren ('
              + (out.sachwert.gnd_quelle === 'modell_gutachterausschuss' ? 'Modell des Sachwertfaktors' : 'Anlage 1 ImmoWertV')
              + '), der Ertragswert mit ' + _gEw + ' Jahren ('
              + (_gndEwQuelle === 'modell_liegenschaftszins' ? 'Modell des Liegenschaftszinssatzes' : 'Anlage 1 ImmoWertV')
              + '). Jedes Verfahren folgt dem Modell, aus dem sein Ausschusswert abgeleitet wurde '
              + '(§ 10 ImmoWertV); die Restnutzungsdauer ist je Modell aus denselben Angaben abgeleitet.',
          };
          out.notes.push(out.gnd_abweichung.hinweis);
        }
      } else {
        out.ertragswert = { available: false, grund: (kern.warnungen[0] || 'Ertragswert nicht berechenbar.') };
      }
    }
    /* v2790 · Punkt 6: gemischte Nutzung mit Gewerbe ohne Nutzungsart - kein Kernlauf, Grund + Nachfrage */
    if (!_gewObjekt && _gewOhneNutzung && _gewJahr != null) {
      out.ertragswert = { available: false, grund: 'gewerbe_ohne_nutzungsart', hinweis: _gewNachfrageText,
        nachfrage: { feld: 'nutzung_gew', auswahl: ['buero_praxis_laden', 'sb_markt', 'lager_logistik'], einheiten: (_gew.ohne_nutzung_nr || null) } };
    }

    /* ═══ v2241 · ERTRAGSWERT FUER GEWERBEOBJEKTE ══════════════════════════
       Pflichtangaben, ohne die das Verfahren ENTFAELLT (kein halbes Rechnen):
         1  Nutzflaeche
         2  Gewerbe-Rohertrag: marktuebliche Miete je Einheit (MFH-
            Konfigurator) oder die Ist-Miete — Letztere gekennzeichnet als
            nicht auf Marktueblichkeit geprueft (§ 31 Abs. 2). Angebotsmieten
            aus dem Gewerbemarkt werden NICHT als marktueblich angesetzt.
         3  ein amtlicher Gewerbe-Liegenschaftszinssatz aus dem Register.
            Ein Wohn-Zinssatz oder ein Auffangwert waere nicht modellkonform.
         4  ein Instandhaltungsansatz nach Anlage 3 je Nutzung (Buero/
            Praxis/Laden 100 %, Lager/Logistik/Produktion 30 %). Hotel und
            Gastronomie fuehrt Anlage 3 nicht.
         5  das Baujahr (RND = GND nach Anlage 1 minus Alter; Anlage 2 gilt
            fuer Wohngebaeude und wird hier nicht angewandt).
       Der Rechenkern ist derselbe wie fuer Wohnen (ErtragswertService). */
    if (_gewObjekt) {
      const _artG = gewerbeArt(ref.gewerbe_art) || null;
      const _flaechenEin = (_gew && _gew.flaechen && Object.keys(_gew.flaechen).length) ? _gew.flaechen : null;
      const _nutzung3 = gewerbeAnlage3(_artG);
      const _flG = _gew ? _num(_gew.wfl_gewerbe) : wfl;
      const _flW = _gew ? (_num(_gew.wfl_wohnen) || 0) : 0;
      let _gJahr = null, _gHerk = null;
      if (_gew) {
        _gJahr = _gewJahr; _gHerk = _gewHerkunft;
      } else if (_num(ref.monthly_net_rent) > 0 && !ref.vacancy) {
        _gJahr = Math.round(_num(ref.monthly_net_rent) * 12); _gHerk = 'ist_ungeprueft';
      }
      let _wJahr = 0;
      const _wohnOk = !(_flW > 0) || (_num(_gew && _gew.wohnen_ist_jahr) > 0 && !(_gew && _gew.wohnen_leer));
      if (_flW > 0 && _wohnOk) _wJahr = _num(_gew.wohnen_ist_jahr);
      /* Nur ein Registersatz, dessen ZWEIG gewerblich ist. `lzs_aus_register`
         allein reicht nicht: die Zweigwahl faellt bei 'gesch' bis zum
         MFH-Zweig zurueck, und ein Wohnsatz waere hier genau der Fehler. */
      const _zweigGew = /buero|gewerbe|gew_dl|ggg|gegi|indwb|handel|hotel|produktion|logistik/
        .test(String(p.lzs_zweig || ''));
      const _lzsG = (p.lzs_aus_register && _zweigGew && _num(p.lzs_pct)) ? Number(p.lzs_pct) : null;
      const _artText = { hotel: 'Hotels', gastro: 'Gastronomie' }[_artG] || 'diese Nutzung';
      /* ══ v2790 · Punkt 1: ohne marktuebliche Miete je Einheit ist der ANKER die Ø Miete der
         Stichprobe des Gewerbe-Zinssatzes (modellansaetze), wo der Satz sie fuehrt. Ist im Band
         ±20 % -> Ist angesetzt (geprueft), ausserhalb -> Ø Miete x Nutzflaeche, Abweichung als
         boG (ohne Vertragslaufzeit nur Szenarien, vorlaeufig). Fehlt die Ø Miete: wie bisher
         Ist-Miete, nicht auf Marktueblichkeit geprueft (indikativ). */
      /* v2790 · Punkt 6: Einheiten ohne eigene Nutzungsart tragen die GEWERBEART DES OBJEKTS, wenn
         eine angegeben ist (dieselbe Regel wie bisher fuer das ganze Objekt ohne Einheitenangabe);
         fehlt auch sie, entfaellt der Ertragswert mit Nachfrage. */
      const _flaechenG = _flaechenEin ? Object.assign({}, _flaechenEin) : (_nutzung3 ? { [_nutzung3]: _flG } : {});
      let _ohneQmG = _gew ? (_num(_gew.ohne_nutzung_qm) || 0) : 0;
      let _ohneUebernommen = false;
      /* v2825 · Marcel 22.10.2026: im Gewerbe-/Industriegebaeude (Gewerbeart gew) wird bei einer
         Einheit ohne eigene Nutzungsart NACHGEFRAGT wie im Wohn-/Geschaeftshaus - nicht die Art
         des Objekts (Halle/Lager, 30 % Instandhaltung) angenommen. Ein Laden in der Halle bekaeme
         sonst 30 % statt 100 % und einen zu hohen Ertragswert. Andere Gewerbearten wie bisher. */
      if (_ohneQmG > 0 && _nutzung3 && _artG !== 'gew') {
        if (_flaechenEin) _flaechenG[_nutzung3] = (_flaechenG[_nutzung3] || 0) + _ohneQmG;
        _ohneQmG = 0; _ohneUebernommen = !!_flaechenEin;
      }
      let _ankerG = null, _gewPostenAnker = [];
      const _gewWohn = _gew ? (_num(_gew.wfl_wohnen) || 0) : 0;
      if (_gHerk === 'ist_ungeprueft' && _lzsG != null && _flG && _gJahr > 0 && !_gewWohn) {
        const _md = modellDurchschnitte(p.lzs_modellansaetze || null);
        if (_md.miete > 0) {
          const istQm = _gJahr / 12 / _flG;
          const r = mieteNachBand(istQm, { unten_qm: _md.miete * (1 - MIETBAND.pct / 100), oben_qm: _md.miete * BAND_OBEN, anker_qm: _md.miete }, _md.miete);
          const ansatz = r.fuehrt ? Math.round(_gJahr) : Math.round(_md.miete * _flG * 12);
          _ankerG = { anker_qm: _md.miete, anker_feld: _md.miete_feld, ist_qm: Math.round(istQm * 100) / 100, herkunft: herkunftNachBand(r),
                      ansatz_jahr: ansatz, ist_jahr: Math.round(_gJahr), band_pct: MIETBAND.pct, band_art: MIETBAND.art };
          if (!r.fuehrt) _gewPostenAnker = [{ nr: 'Gewerbe', differenz_jahr: Math.round(_gJahr) - ansatz,
            befristet_bis: ref.mv_befristet_bis || null, kuendigungsverzicht_bis: ref.mv_kuendigungsverzicht_bis || null,
            abw_jahre: Number(ref.mv_abw_jahre) > 0 ? Number(ref.mv_abw_jahre) : null }];
          _gJahr = ansatz; _gHerk = 'anker_lzs';
        }
      }
      let _sperreG = null;
      if (!_flG) _sperreG = ['flaeche_fehlt', 'Die Nutzfläche des Gewerbeobjekts fehlt.'];
      else if (_ohneQmG > 0 && !(_artG && !_nutzung3)) _sperreG = ['gewerbe_ohne_nutzungsart', gewerbeNutzungNachfrage(_gew)];   /* v2790 · Punkt 6 */
      else if (_gJahr == null) {
        _sperreG = ['keine_gewerbemiete', 'Für das Gewerbeobjekt liegt weder eine marktübliche Miete '
          + 'noch eine Ist-Miete vor' + (ref.vacancy ? ' (als leerstehend erfasst)' : '') + ' (§ 31 Abs. 2 ImmoWertV). '
          + 'Angebotsmieten aus dem Gewerbemarkt werden nicht als marktüblich angesetzt — sie sind nicht auf '
          + 'Lage, Zuschnitt und Ausstattung des Objekts geprüft. Die Ist-Miete im Reiter Miete oder die '
          + 'marktübliche Miete je Gewerbeeinheit eintragen.'];
      } else if (!_wohnOk) {
        _sperreG = ['wohnteil_ohne_miete', 'Das Gewerbeobjekt enthält ' + Math.round(_flW) + ' m² Wohnfläche, '
          + 'für die keine Ist-Miete vorliegt (oder Einheiten leer stehen). Wohnmieten aus Angeboten werden in '
          + 'einem Gewerbeobjekt nicht angesetzt. Für ein Wohn- und Geschäftshaus die Objektart MFH wählen — '
          + 'dann rechnet der Bericht Wohnen und Gewerbe getrennt.'];
      } else if (_lzsG == null) {
        _sperreG = ['kein_gewerbe_lzs', 'Für diesen Ort führt das Register keinen amtlichen '
          + 'Liegenschaftszinssatz für diese gewerbliche Nutzung. Ein Zinssatz für Wohnnutzung oder ein '
          + 'gesetzlicher Auffangwert wäre für Gewerbe nicht modellkonform (§ 10, § 21 Abs. 2 ImmoWertV). '
          + 'Der zuständige Gutachterausschuss führt ihn gegebenenfalls in seinem Grundstücksmarktbericht.'];
      } else if (!_flaechenEin && !_nutzung3) {
        _sperreG = ['keine_anlage3_nutzung', _artG
          ? 'Anlage 3 ImmoWertV führt für ' + _artText + ' keinen Instandhaltungsansatz; ein eigener Ansatz '
            + 'wäre eine sachverständige Festlegung, die dieser Bericht nicht trifft.'
          : 'Die Gewerbeart (Büro, Laden, Hotel, Halle …) ist nicht angegeben — ohne sie gibt es weder den '
            + 'Instandhaltungsansatz nach Anlage 3 noch die Gesamtnutzungsdauer nach Anlage 1.'];
      } else if (!buildYear) {
        _sperreG = ['kein_baujahr', 'Ohne Baujahr ist keine Restnutzungsdauer bestimmbar.'];
      }
      if (_sperreG) {
        out.ertragswert = { available: false, grund: _sperreG[0], hinweis: _sperreG[1], gewerbe: true };
        if (_sperreG[0] === 'gewerbe_ohne_nutzungsart') out.ertragswert.nachfrage = { feld: 'nutzung_gew',
          auswahl: ['buero_praxis_laden', 'sb_markt', 'lager_logistik'], einheiten: (_gew && _gew.ohne_nutzung_nr) || null };
        out.notes.push('Ertragswert entfällt: ' + _sperreG[1]);
      } else {
        const _gndG = gndNachArt(gewerbeGndSchluessel(_artG) || (_flaechenEin && _flaechenEin.lager_logistik ? 'lager' : 'buero'));
        const _rndG = rndSchaetzung(ref, _gndG);
        const bwErgebnisG = p.bodenwert
          ? p.bodenwert
          : { vollstaendig: bodenwert != null, wert: bodenwert,
              quelle: { brw_sqm: brw, herkunft: brw ? ErtragswertService.brwHerkunft(landValue) : 'manuell' } };   /* v2390 */
        const einG = {
          objektart: 'gewerbe', baujahr: buildYear, baustatus: ref.baustatus || 'bestand',
          wohnflaeche_qm: _flW, anzahl_we: _gew ? (_num(_gew.n_wohnen) || 0) : 0,
          stichtag_jahr: nowYear,
          miete_markt_jahr: _wJahr, gewerbe_jahr: _gJahr, gewerbe_herkunft: _gHerk,
          gewerbe_ist_jahr: _gew ? _num(_gew.ist_jahr) : _gJahr,
          gewerbe_flaechen: _flaechenG,   /* v2790 */
          gewerbe_ohne_nutzung_qm: _ohneQmG || null,
          miete_quelle: _gHerk === 'marktueblich' ? 'marktübliche Gewerbemiete (eigene Angabe), je Einheit gegen das Band ±' + MIETBAND.pct + ' % geprüft'
            : (_gHerk === 'anker_lzs' ? (_ankerG.herkunft === 'ist_im_band' ? 'Ist-Miete Gewerbe, im Band ±' + MIETBAND.pct + ' % um die Ø Miete des Liegenschaftszinssatzes'
              : 'Ø Miete des Liegenschaftszinssatzes (Ist-Miete außerhalb des Bandes ±' + MIETBAND.pct + ' %)') : 'Ist-Miete Gewerbe'),
          stellplatz_anz: (_num(ref.garages) || 0) + (_num(ref.outdoor_parking) || 0),
          garagen_anz: _num(ref.garages) || 0, aussen_anz: _num(ref.outdoor_parking) || 0,
          stellplatz_miete_monat: _num(p.stellplatz_miete_monat),
          modellversion: p.modellversion || null,
          gnd_jahre: _gndG, rnd_jahre: _rndG,
          sonstige_jahr: _num(ref.sonstige_jahr), sonstige_dauer_jahre: _num(ref.sonstige_dauer_jahre),
          /* v3670 · `ze` fehlte im Gewerbezweig ganz - beim reinen Gewerbeobjekt fiel die Stellplatzmiete still weg */
          zusatz_jahr: _num(ref.zusatz_ertrag_jahr), zusatz_aufgeteilt: ref.zusatz_aufgeteilt === true, zusatz_stellplatz_jahr: _num(ref.zusatz_stellplatz_jahr),
          zusatz_kueche_jahr: _num(ref.zusatz_kueche_jahr), zusatz_sonst_jahr: _num(ref.zusatz_sonst_jahr),
          lzs_pct: _lzsG, lzs_quelle: p.lzs_quelle || 'register', lzs_stufe: p.lzs_stufe || null,
          lzs_herabgestuft: !!p.lzs_herabgestuft,
          lzs_streuung_pp: p.lzs_streuung_pp != null ? p.lzs_streuung_pp : null,
          lzs_massstab: p.lzs_massstab || null,
          bwk_modus: 'normiert',
          bwk_verwaltung_je_we: _num(p.bwk_verwaltung_je_we),
          bwk_instandhaltung_je_qm: _num(p.bwk_instandhaltung_je_qm),
          bwk_mietausfall_pct: _num(p.bwk_mietausfall_pct),
          bwk_betrieb_nul_jahr: _num(p.bwk_betrieb_nul_jahr),
          bog_eur: (function () { const n = Number(p.bog_eur); return Number.isFinite(n) && n !== 0 ? n : null; })(),
          bog_grund: p.bog_grund || null,
        };
        let kernG = ErtragswertService.ertragswert(einG, bwErgebnisG);
        if (_ohneUebernommen) out.notes.push('Gewerbeeinheiten ohne eigene Nutzungsart sind mit der Gewerbeart des Objekts angesetzt (Instandhaltung nach Anlage 3).');
        /* v2770 · E2 je Gewerbeeinheit (gewerbeMietPosten): boG nach dem ersten Kernlauf, Zins/RND des Kerns */
        let _mietBogG = null;
        const _gewPostenG = (_gew && _gHerk === 'marktueblich') ? gewerbeMietPosten(_gew) : _gewPostenAnker;   /* v2790: Band */
        if (kernG.vollstaendig && kernG.wert != null && _gewPostenG.length) {
          _mietBogG = mietabweichungBog(_gewPostenG, kernG.lzs ? kernG.lzs.pct : _lzsG, kernG.nutzungsdauer ? kernG.nutzungsdauer.rnd : _rndG, _wst.datum);   /* v3010 */
          const _dopG = !!(einG.bog_eur && /miet|overrent|underrent|mehrertrag|minderertrag/i.test(String(einG.bog_grund || '')));
          if (!_dopG && (_mietBogG.n_angesetzt || _mietBogG.n_offen)) {
            einG.bog_posten = _mietBogG.n_angesetzt && _mietBogG.angesetzt_eur ? [{ pos: 'besonderes objektspezifisches Merkmal: Mietabweichung Gewerbe', wert: _mietBogG.angesetzt_eur,
              detail: 'Reinertragsdifferenz je Jahr (Bewirtschaftungskosten gleich): ' + _mietBogG.zeilen.filter((x) => x.angesetzt && x.barwert_eur).map((x) => (x.nr ? x.nr + ': ' : '') + (x.differenz_jahr > 0 ? '+' : '−')
                + Math.abs(x.differenz_jahr).toLocaleString('de-DE') + ' €/Jahr über ' + String(x.jahre).replace('.', ',') + ' J.').join('; ') }] : null;
            einG.vorlaeufig_vor_bog = !!_mietBogG.n_offen;
            kernG = ErtragswertService.ertragswert(einG, bwErgebnisG);
            if (_mietBogG.n_offen && _mietBogG.szenarien) {
              const s0 = _mietBogG.szenarien[0], s2 = _mietBogG.szenarien[_mietBogG.szenarien.length - 1];
              const _e = (x) => (x > 0 ? '+' : (x < 0 ? '−' : '')) + Math.abs(Math.round(x)).toLocaleString('de-DE') + ' €';
              out.notes.push('Die Abweichung der Ist-Miete Gewerbe vom marktüblichen Ansatz (' + _e(_mietBogG.offen_differenz_jahr) + ' im Jahr) ist ohne bekannte Restlaufzeit nicht angesetzt. Je nach Dauer macht sie '
                + _e(s0.barwert_eur) + ' (' + s0.jahre + ' Jahre) bis ' + _e(s2.barwert_eur) + ' (' + s2.jahre + ' Jahre) aus — Szenarien, keine gesetzliche Annahme. Mit der Restlaufzeit je Gewerbeeinheit (Mietvertrag) wird sie beziffert.');
            }
          }
        }
        out.ertragswert_kern = kernG;
        if (kernG.vollstaendig && kernG.wert != null) {
          const holG = (t) => { const r = kernG.staffel.find((s) => s.pos.indexOf(t) >= 0); return r ? r.wert : null; };
          out.ertragswert = {
            available: true, gewerbe: true, gewerbe_art: _artG,
            rohertrag_pa_eur: holG('= Rohertrag'),
            bwk_pa_eur: Math.abs(holG('Bewirtschaftungskosten') || 0),
            reinertrag_pa_eur: holG('= Reinertrag'),
            liegenschaftszins_pct: kernG.lzs ? kernG.lzs.pct : _lzsG,
            liegenschaftszins_stufe: kernG.lzs ? kernG.lzs.stufe : null,
            liegenschaftszins_zweig: p.lzs_zweig || null,
            streuung_pct: _num(p.lzs_streuung_pct),
            liegenschaftszins_min: _num(p.lzs_min), liegenschaftszins_max: _num(p.lzs_max),
            liegenschaftszins_herabgestuft: !!p.lzs_herabgestuft,
            liegenschaftszins_quelle: kernG.lzs ? kernG.lzs.quelle : null,
            liegenschaftszins_quelle_link: p.lzs_quelle_link || null,
            liegenschaftszins_quellenvermerk: p.lzs_quellenvermerk || null,
            liegenschaftszins_lizenz: p.lzs_lizenz || null,
            liegenschaftszins_quelle_url: p.lzs_quelle_url || null,
            liegenschaftszins_berichtsjahr: p.lzs_berichtsjahr || null,
            miete_quelle: einG.miete_quelle, miete_erfasst: true,
            /* v2595 · auch hier nur mit Modellpruefung „im_modell“ (vorher: _gHerk === 'marktueblich') */
            ...(function () {
              const _flS = (_flG || 0) + (_flW || 0);
              const _mpG = pruefeModell(p.lzs_modellansaetze || null, {
                miete_qm: _flS > 0 ? Math.round(((_gJahr || 0) + (_wJahr || 0)) / 12 / _flS * 100) / 100 : null,
                rnd_jahre: kernG.nutzungsdauer ? kernG.nutzungsdauer.rnd : _rndG, flaeche_qm: _flS || null,
              }, { ausschuss: p.lzs_ausschuss || null, berichtsjahr: p.lzs_berichtsjahr || null, zweig: p.lzs_zweig || null });
              const _mkG = mieteModellkonform(_mpG);
              kernG.belastbarkeit = ErtragswertService.belastbarkeitMitModell(kernG.belastbarkeit, _mpG);
              if (_mpG.geprueft && _mpG.abweichend.length) out.notes.push('Modellprüfung des Liegenschaftszinses: ' + _mpG.text);
              return { miete_modellkonform: _gHerk !== 'ist_ungeprueft' ? _mkG.wert : (_mkG.wert === true ? false : _mkG.wert),
                       miete_modellkonform_grund: _gHerk !== 'ist_ungeprueft' ? _mkG.grund : 'Gewerbemiete = Ist-Miete, nicht auf Marktüblichkeit geprüft; ' + _mkG.grund,
                       modellpruefung: _mpG };
            })(),
            miete_qm: null, miete_vergleich: null,
            gewerbe_herkunft: _gHerk,
            gewerbe_band: _gHerk === 'marktueblich' ? (_gew ? gewerbeNachBand(_gew) : null) : (_ankerG || null),   /* v2790 */
            miete_bog: _mietBogG, vorlaeufig_vor_bog: !!(_mietBogG && _mietBogG.n_offen),   /* v2770 */
            restnutzungsdauer_jahre: kernG.nutzungsdauer ? kernG.nutzungsdauer.rnd : _rndG,
            gesamtnutzungsdauer_jahre: _gndG,
            vervielfaeltiger: kernG.barwertfaktor,
            bodenwert_eur: bwErgebnisG.vollstaendig ? bwErgebnisG.wert : null,
            bodenwert_fehlt: !bwErgebnisG.vollstaendig,
            value_eur: kernG.wert, staffel: kernG.staffel,
            belastbarkeit: kernG.belastbarkeit, sensitivitaet: kernG.sensitivitaet,
            verfahren: kernG.verfahren, modellversion: kernG.modellversion,
            indikativ: _gHerk === 'ist_ungeprueft',
          };
          out.notes.push('Ertragswert Gewerbe: Gesamtnutzungsdauer ' + _gndG + ' Jahre (Anlage 1 ImmoWertV'
            + ((GND_TABELLE.geprueft || gndNachAnlage1Belegt(gewerbeGndSchluessel(_artG) || (_flaechenEin && _flaechenEin.lager_logistik ? 'lager' : 'buero'))) ? '' : ', Tabellenstand nicht gegen den Verordnungstext verifiziert')
            + '), Restnutzungsdauer ' + _rndG + ' Jahre geschätzt (GND minus Alter; Anlage 2 gilt für Wohngebäude). '
            + (_gHerk === 'marktueblich' ? 'Rohertrag aus der eingegebenen marktüblichen Gewerbemiete;' + gewerbeBandText(_gew ? gewerbeNachBand(_gew) : null)
              : _gHerk === 'anker_lzs' ? ('Keine marktübliche Miete je Einheit eingetragen; Anker ist die Ø Miete der Stichprobe des Liegenschaftszinssatzes ('
                + String(_ankerG.anker_qm).replace('.', ',') + ' €/m²). Die Ist-Miete (' + String(_ankerG.ist_qm).replace('.', ',') + ' €/m²) liegt '
                + (_ankerG.herkunft === 'ist_im_band' ? 'im Band ±' + MIETBAND.pct + ' % und ist angesetzt.' : 'außerhalb des Bandes ±' + MIETBAND.pct + ' %; angesetzt ist die Ø Miete, die Abweichung ist ein besonderes objektspezifisches Merkmal.')
                + ' Das Band ist eine DealPilot-Setzung; die ImmoWertA nennt keine Zahl (31.2 a), keine gesetzliche Grenze.')
              : 'Rohertrag = Ist-Miete, nicht auf Marktüblichkeit geprüft (§ 31 Abs. 2 ImmoWertV) — der Ertragswert ist indikativ.'));
          kernG.warnungen.forEach((w) => { if (out.notes.indexOf(w) < 0) out.notes.push(w); });
          kernG.hinweise.forEach((h) => { if (out.notes.indexOf(h) < 0) out.notes.push(h); });
        } else {
          out.ertragswert = { available: false, gewerbe: true,
            grund: (kernG.warnungen[0] || 'Ertragswert nicht berechenbar.') };
        }
      }
    }

    // ================= VERGLEICH =================
    const vgl = valuation && valuation.market_value ? valuation.market_value.estimated : null;
    /* v3008a · EIN AMTLICHER VERGLEICHSWERT BRAUCHT KEIN ZWEITES VERFAHREN.
       Der ganze Vergleichs- und Verfahrensblock hing an Ertrags- ODER Sachwert. Eine
       Eigentumswohnung ohne Miteigentumsanteil und BGF hat beides nicht - und verlor damit
       auch den amtlichen Vergleichsfaktor, obwohl der fuer sie das fuehrende Verfahren ist
       (gemessen 27.10.2026, Konstanz ETW, Bericht 363: Faktor 4.800 EUR/m2 im Protokoll,
       im Bericht nichts). Jetzt oeffnet ihn auch ein verfuegbarer amtlicher Vergleichsfaktor
       bzw. Immobilienrichtwert. */
    const _vglAmtlichDa = !!((p.register_vergleichsfaktor && p.register_vergleichsfaktor.verfuegbar)
      || (p.amtlicher_vergleichsfaktor && p.amtlicher_vergleichsfaktor.verfuegbar)
      || (p.irw && p.irw.verfuegbar));
    /* v3242 · ETW ohne amtliche Grundlage: der Vergleichswert aus Angebotspreisen MINUS ABSCHLAG fuehrt
       (Marcel 09.11.2026, lib/verfahrenswahl.js, Stufe M). Die Zahl ist market_value.estimated - der
       Abschlag ist dort schon abgezogen (ValuationService v2367/v3021), hier wird nichts gerechnet.
       Ohne Abschlagsangabe (rohe Angebotspreise) fuehrt sie nicht. Die Wahl selbst trifft
       fuehrendesVerfahren(); sie oeffnet den Block auch, wenn weder Ertrags- noch Sachwert rechnen. */
    const _ab = (valuation && valuation.market_value && valuation.market_value.angebot_abschlag) || null;
    const _vglAngebot = (Number(vgl) > 0 && _ab && _ab.pct != null && Number.isFinite(Number(_ab.pct)))
      ? { abschlag_pct: Number(_ab.pct), abschlag_herkunft: _ab.herkunft || null } : null;
    const _etwAngebot = !!_vglAngebot && fuehrendesVerfahren({ objektart: ref.property_type, wohneinheiten: ref.units,
      nutzung: ref.usage_type, vergleichsbasis: null, angebotswert: _vglAngebot }).basis === 'angebote';
    if (out.sachwert.available || out.ertragswert.available || _vglAmtlichDa || _etwAngebot) {
      /* v1049-WFLA-3 · Der Flaechenbefund gehoert in den Bericht, nicht nur
     * ins Log. Eine stille Annahme ueber den Bodenwert ist dieselbe Sorte
     * Fehler wie die stille Standardstufe 3. */
    /* v1053-WIRW-4 · Der Immobilienrichtwert gehoert in den Bericht — auch
     * und gerade dann, wenn es keinen gibt. "Fuer diese Gemeinde noch
     * nicht beschlossen" ist eine Auskunft, kein Fehler. */
    /* ══ v2660 · E7 · DER VERGLEICHSWERT AUS DEM IMMOBILIENRICHTWERT ══════════
       Der Kern (lib/vergleichswert_irw.js, v2620) rechnet IRW × Umrechnungskoeffizienten
       DES Ausschusses × Wohnflaeche, Stufe A. Die Merkmale kommen nur aus dem Objekt
       (objektAusRef - nichts erfunden); fehlt eines, steht der Grund mit dem Weg da.
       Die Marktpreisindikation aus Angeboten bleibt getrennt und heisst weiter so. */
    let _vwIrw = null;
    if (p.irw) {
      out.irw = p.irw;
      /* nur mit den Zonenmerkmalen (roh, seit v2620) - aeltere Abrufe fuehren sie nicht */
      if (p.irw.verfuegbar && p.irw.roh && typeof p.irw.roh === 'object') {
        try {
          const _bogV = [];
          const _bv = Number(p.bog_eur);
          if (Number.isFinite(_bv) && _bv !== 0) {
            _bogV.push({ pos: 'besondere objektspezifische Grundstücksmerkmale (eigene Angabe)', eur: _bv,
              detail: (p.bog_grund ? String(p.bog_grund) + ' · ' : '') + '§ 8 Abs. 3 ImmoWertV' });
          }
          _vwIrw = vergleichswertIrw({ irw: p.irw, objekt: objektAusRef(ref, { bodenrichtwert: brw }),
            bog: _bogV, ersatz_teilmarkt: !!p.irw.ebene_ersatz });
        } catch (e) {
          _vwIrw = { verfuegbar: false, grund: 'fehler', hinweis: 'Die Umrechnung des Immobilienrichtwerts ist fehlgeschlagen: ' + e.message };
        }
        _vwIrw.bezeichnung = 'Vergleichswert (§ 24 ImmoWertV, Immobilienrichtwert)';
        if (!_vwIrw.verfuegbar) {
          /* „fehlt: …" mit dem Ort der Angabe - nur fuer Merkmale, die der Ausschuss umrechnet */
          const _fg = (_vwIrw.gruende || []).filter((g) => g.grund === 'merkmal_fehlt');
          _vwIrw.fehlt_text = _fg.map((g) => {
            const k = [].concat(g.eingabe || []).slice(-1)[0];
            return (g.name || g.id) + (EINGABE_ORT[k] ? ' — ' + EINGABE_ORT[k] : '');
          });
        }
        out.vergleichswert_irw = _vwIrw;
      }
      if (_vwIrw && _vwIrw.verfuegbar) {
        const _vt = 'Vergleichswert nach § 24 ImmoWertV aus dem Immobilienrichtwert (' + (_vwIrw.quelle && _vwIrw.quelle.ausschuss || 'Gutachterausschuss')
          + '): ' + Number(_vwIrw.vergleichswert_eur).toLocaleString('de-DE') + ' € (' + Number(_vwIrw.wert_qm).toLocaleString('de-DE')
          + ' €/m²), umgerechnet mit den Koeffizienten des Ausschusses, Stufe A.';
        out.notes.push(_vt);
      } else if (_vwIrw && !_vwIrw.verfuegbar) {
        /* Der Richtwert liegt vor, rechnet aber nicht: Grund und Weg (alte Abweichungsnotiz
           sagte „nicht angewendet" - jetzt steht da, WARUM). */
        const _ft = _vwIrw.fehlt_text || [];
        const _rest = (_vwIrw.gruende || []).filter((g) => g.grund !== 'merkmal_fehlt').map((g) => g.text);
        _vwIrw.hinweis_kunde = _ft.length
          ? 'Für den Vergleichswert aus dem Immobilienrichtwert (' + Number(p.irw.wert_qm).toLocaleString('de-DE') + ' €/m²'
            + (p.irw.zonennummer ? ', Zone ' + p.irw.zonennummer : '') + ') fehlt ' + (_ft.length === 1 ? 'die Angabe' : 'je eine Angabe') + ': '
            + _ft.join('; ') + '.' + (_rest.length ? ' Außerdem: ' + _rest.join(' · ') + '.' : '')
            + ' Ohne sie wird nicht umgerechnet — kein Verfahren rechnet halb; der Richtwert bleibt Orientierung.'
          : String(_vwIrw.hinweis || '').trim();
        out.notes.push(_vwIrw.hinweis_kunde);
      } else if (p.irw.verfuegbar && p.irw.abweichung && p.irw.abweichung.hinweis
          && out.notes.indexOf(p.irw.abweichung.hinweis) < 0) {
        out.notes.push(p.irw.abweichung.hinweis);   /* aeltere Abrufe ohne Zonenmerkmale */
      } else if (!p.irw.verfuegbar && p.irw.hinweis
                 && out.notes.indexOf(p.irw.hinweis) < 0) {
        out.notes.push(p.irw.hinweis);
      }
    }
    /* v1059-WMIET-4 · Traegt der Zinssatz den Modellvermerk und liegt eine
     * Mietpreisuebersicht vor, fuehrt die amtliche Miete den Ertragswert.
     * Paragraf 10: derselbe Modellansatz, aus dem der Zinssatz stammt.
     * Die Portalmiete bleibt sichtbar — der Abstand ist selbst eine
     * Aussage ueber den Markt. */
    /* v1060-WVF-4 · Der amtliche Vergleichsfaktor gehoert in den Bericht —
     * auch dann, wenn er nicht fuehrt. Dass ein Objekt aus dem
     * Anwendungsbereich des Ausschusses faellt, ist selbst eine Auskunft. */
    /* v1061-WVER-2 · Paragraf 6 Abs. 1 ImmoWertV: die Verfahren sind nach
     * der Art des Objekts zu waehlen. Der Marktbericht gibt die Regel vor —
     * Ein- und Zweifamilienhaeuser ueber den Sachwert, Renditeobjekte ueber
     * den Ertragswert, typisches Wohnungseigentum ueber den Vergleich.
     * Feste Regel, kein Gefuehl: derselbe Objekttyp bekommt immer dieselbe
     * Behandlung. */
    /* ══ v1971 · DIE BASIS DES VERGLEICHS WIRD GEMESSEN ════════════════

       Ein Vergleichswertverfahren darf nur fuehren, wenn KAUFPREISE
       dahinterstehen (Paragraf 25 Abs. 1 ImmoWertV). Beide hier
       moeglichen Grundlagen sind kaufpreisbasiert und sagen das selbst:

         amtlicher Vergleichsfaktor  Paragraf 20, aus der
                                     Kaufpreissammlung des Ausschusses
         Immobilienrichtwert         beurkundete Kaufpreise, BORIS

       Fehlen beide, bleibt nur der Median aus Portalinseraten — und der
       ist ein ANGEBOTSPREIS. Dann gibt es kein fuehrendes Verfahren.
       Siehe den Block in lib/verfahrenswahl.js. */
    /* v1977: DRITTE kaufpreisbasierte Grundlage — der amtliche
       Vergleichsfaktor aus dem Register (§ 20 ImmoWertV, aus der
       Kaufpreissammlung). Er wird in ReportOrchestrator gelesen und
       trägt dort schon die `verwendung`-Prüfung: Sätze, die der
       Ausschuss nur für die steuerliche Bewertung freigibt, kommen
       bereits mit `verfuegbar: false` an. Hier wird deshalb nur noch
       `verfuegbar` gefragt — die Entscheidung fällt an der Stelle, die
       den Satz gelesen hat. */
    /* ══ v2380 · DIE BESCHRIFTUNG FOLGT DEM, WAS GERECHNET WURDE ══════════
       Bis hier hiess `vergleichswert_eur` „Vergleichswert · amtliche
       Grundlage aus der Kaufpreissammlung", sobald IRGENDEINE amtliche
       Grundlage existierte - auch ausserhalb ihres Anwendungsbereichs
       (Hueellhorst: Vergleichsfaktor fuer ETW in Objekten > 2 WE, 50-120 m²)
       oder ganz ohne Einfluss auf die Zahl (Hiddenhausen: Immobilienrichtwert
       1.700 €/m², gerechnet wurde der Angebotsmedian). Die Zahl war in allen
       drei Pruefberichten (220-231) der Angebotsmedian minus Abschlag.
       Jetzt: amtlich heisst es nur, wenn ein amtlicher Wert IM
       Anwendungsbereich vorliegt UND die Zahl aus ihm gebildet wird.
       Der Immobilienrichtwert wird hier nicht angewandt (dafuer fehlen die
       Umrechnungskoeffizienten der Anlage) - er bleibt Auskunft. */
    let _amtVgl = null;
    const _avf = p.amtlicher_vergleichsfaktor, _rvf = p.register_vergleichsfaktor;
    /* v2660 · E7: der Vergleichswert aus dem Immobilienrichtwert geht vor - er ist auf die
       Zone UND mit den Koeffizienten des Ausschusses auf das Objekt bezogen. */
    if (_vwIrw && _vwIrw.verfuegbar && Number(_vwIrw.vergleichswert_eur) > 0) {
      _amtVgl = { wert_eur: Math.round(Number(_vwIrw.vergleichswert_eur)), faktor_qm: _vwIrw.wert_qm || null,
        rechnung: 'Immobilienrichtwert ' + Number(p.irw.wert_qm).toLocaleString('de-DE') + ' €/m² × Koeffizienten '
          + String(Math.round(_vwIrw.produkt * 10000) / 10000).replace('.', ',') + ' = '
          + Number(_vwIrw.wert_qm).toLocaleString('de-DE') + ' €/m² × ' + String(ref.living_area).replace('.', ',') + ' m²'
          /* v3011 · W4 · Stand des Richtwerts; ohne amtlichen Index nicht fortgeschrieben */
          + ' · Stand des Ausschusses: ' + (p.irw && p.irw.stichtag ? String(p.irw.stichtag).replace(/^\d{2}\.(\d{2})\.(\d{4})$/, '$1/$2') : '?')
          + ', nicht auf den Stichtag fortgeschrieben (kein amtlicher Index)',
        quelle: (_vwIrw.quelle && _vwIrw.quelle.umrechnung_url) || null,
        ausschuss: (_vwIrw.quelle && _vwIrw.quelle.ausschuss) || null,
        art: 'immobilienrichtwert', stufe: 'A' };
    } else if (_avf && _avf.verfuegbar && _avf.fuehrend !== false && !_avf.ausserhalb_grenzen
        && Number(_avf.wert_eur) > 0) {
      _amtVgl = { wert_eur: Math.round(Number(_avf.wert_eur)), faktor_qm: _avf.faktor_qm || null,
        rechnung: _avf.rechnung || null, quelle: _avf.quelle || null, ausschuss: _avf.ausschuss || null,
        art: 'vergleichsfaktor' };
    } else if (_rvf && _rvf.verfuegbar && Number(_rvf.wert_eur) > 0) {
      _amtVgl = { wert_eur: Math.round(Number(_rvf.wert_eur)), faktor_qm: _rvf.faktor_qm || null,
        rechnung: _rvf.rechenweg || null, quelle: _rvf.quelle_url || null, ausschuss: _rvf.ausschuss || null,
        art: 'vergleichsfaktor_register' };
    }
    const _vglKaufpreise = !!_amtVgl;
    out.verfahrenswahl = fuehrendesVerfahren({
      objektart: ref.property_type, wohneinheiten: ref.units, nutzung: ref.usage_type,
      vergleichsbasis: _vglKaufpreise ? 'kaufpreise' : null,
      angebotswert: _vglAngebot,   /* v3242 · nur ohne Kaufpreisbasis wirksam (Stufe M) */
    });
    /* v3242 · Stufe M: der Weg zum zustaendigen Ausschuss - Link (quellen_links.js) und, wo belegt,
       das Funktionspostfach der Geschaeftsstelle (ausschuss_kontakte.json). */
    if (out.verfahrenswahl && out.verfahrenswahl.basis === 'angebote') {
      let _q = null, _mail = null;
      try {
        const _ags = (p && p.ags) || ref.ags || null;
        _q = _ags ? quelleFuer(_ags) : null;
        if (_q && _q.stelle) _mail = kontaktMail(_ags, _q.stelle);
      } catch (e) { _q = null; }
      const _w = wegVergleichsfaktor({ stelle: _q && _q.stelle, url: _q && _q.url, email: _mail,
        landesebene: !!(_q && _q.herkunft === 'landestabelle'),
        kosten: _q ? (quellenSatz(_q, 'Vergleichsfaktoren') || {}).kosten || null : null });
      out.verfahrenswahl.weg = _w.text;
      out.verfahrenswahl.weg_quelle = _w;
    }
    /* v2660 · E7 · Mit dem Vergleichswert aus dem Immobilienrichtwert waehlt verfahrenMitIrw
       (verfahrenswahl.js, v2620): ETW -> Vergleichswert fuehrt; EFH/ZFH mit amtlichem
       Sachwertfaktor -> Sachwert fuehrt, Vergleichswert zweites Verfahren; EFH ohne
       Sachwertfaktor -> Vergleichswert fuehrt; MFH -> Ertragswert fuehrt, Vergleichswert
       zweites. Ohne diesen Wert bleibt die Wahl wie bisher. */
    if (_amtVgl && _amtVgl.art === 'immobilienrichtwert') {
      const _swfAmtlich = !!(out.sachwert && out.sachwert.available && !out.sachwert.vorlaeufig
        && !out.sachwert.pauschal && out.sachwert.marktangepasst);
      const _vm = verfahrenMitIrw({ objektart: ref.property_type, wohneinheiten: ref.units, nutzung: ref.usage_type,
        irw_vergleichswert: true, sachwertfaktor: _swfAmtlich });
      if (_vm && _vm.fuehrend) {
        out.verfahrenswahl = { verfahren: _vm.fuehrend, grund: _vm.grund, quelle: _vm.quelle || null,
          weitere: _vm.weitere || [], basis: _vm.basis || null };
      }
    }
    /* v2380 · KEIN FUEHRENDES VERFAHREN, DAS NICHT GERECHNET WURDE.
       Hueellhorst (ETW ohne BGF, Bericht 223): „Fuehrend: Sachwertverfahren"
       stand neben einem Sachwert, der gar nicht ausgewiesen war. Dann wird
       das Verfahren benannt, das fuehren WUERDE, und was ihm fehlt. */
    if (out.verfahrenswahl && out.verfahrenswahl.verfahren) {
      const _vk = out.verfahrenswahl.verfahren;
      /* v2390 · der Pauschal-Sachwert fuehrt nicht - er ist kein Sachwert nach NHK 2010. */
      const _gerechnet = _vk === 'sachwert' ? !!(out.sachwert && out.sachwert.available && !out.sachwert.pauschal)
        : _vk === 'ertragswert' ? !!(out.ertragswert && out.ertragswert.available)
          : _vk === 'vergleichswert' ? (_vglKaufpreise || (out.verfahrenswahl.basis === 'angebote' && !!_vglAngebot)) : true;   /* v3242 */
      if (!_gerechnet) {
        const _gGrund = String((_vk === 'sachwert' ? (out.sachwert && out.sachwert.grund)
          : (out.ertragswert && out.ertragswert.grund)) || '').trim();
        const _fehltWas = (_vk === 'sachwert' && istWohnung && !(_bgfWhg > 0))
          ? 'die Brutto-Grundfläche (BGF)'
          : (_vk === 'sachwert' && out.sachwert && out.sachwert.pauschal)   /* v2390 */
            ? ((out.sachwert.fehlt && out.sachwert.fehlt.length)
              ? 'die Angabe ' + out.sachwert.fehlt.join(' und ')
              : 'ein Kostenkennwert der NHK 2010')
          : _vk === 'vergleichswert'
            ? ((_vwIrw && _vwIrw.fehlt_text && _vwIrw.fehlt_text.length)   /* v2660 */
              ? 'für die Umrechnung des Immobilienrichtwerts die Angabe ' + _vwIrw.fehlt_text.map((t) => t.split(' — ')[0]).join(' und ')
              : 'ein amtlicher Vergleichsfaktor im Anwendungsbereich')
            : ('eine Pflichtangabe' + (_gGrund ? ' (' + _gGrund.replace(/\.$/, '') + ')' : ''));
        const _vName = { sachwert: 'Sachwertverfahren', ertragswert: 'Ertragswertverfahren',
          vergleichswert: 'Vergleichswertverfahren' }[_vk];
        out.verfahrenswahl = {
          verfahren: null, waere: _vk, nicht_gerechnet: true,
          fehlt: _vk === 'sachwert' && istWohnung && !(_bgfWhg > 0) ? 'bgf' : null,
          grund: out.verfahrenswahl.grund,
          quelle: out.verfahrenswahl.quelle || null,
          weg: 'Führend wäre das ' + _vName + '; es konnte nicht gerechnet werden, weil '
            + _fehltWas.replace(/\.$/, '') + ' fehlt. Kein Verfahren rechnet halb — '
            + 'mit dieser Angabe wird es ausgewiesen.',
        };
      }
    }
    if (out.verfahrenswahl && out.verfahrenswahl.grund) {
      /* v1971: ohne fuehrendes Verfahren steht das AUCH im Bericht —
         „—" als Verfahrensname war eine Leerstelle, die wie ein Fehler
         aussah. */
      const _vn = { sachwert: 'Sachwertverfahren', ertragswert: 'Ertragswertverfahren',
        vergleichswert: 'Vergleichswertverfahren' }[out.verfahrenswahl.verfahren];
      /* v3242 · Stufe M: Kennzeichnung am Namen, der Weg zum Ausschuss gleich dahinter */
      const _vwM = out.verfahrenswahl.basis === 'angebote';
      out.notes.push(_vn
        ? 'Führendes Verfahren: ' + _vn + (_vwM ? ' (' + NAME_ANGEBOT + ', Stufe ' + STUFE_ANGEBOT + ')' : '') + '. '
          + out.verfahrenswahl.grund + (_vwM && out.verfahrenswahl.weg ? ' ' + out.verfahrenswahl.weg : '')
        : 'Kein führendes Verfahren ausgewiesen. ' + out.verfahrenswahl.grund
          + (out.verfahrenswahl.weg ? ' ' + out.verfahrenswahl.weg : ''));
    }

    /* ══ v3043 · SACHWERT NUR, WO ER GEBRAUCHT WIRD ══════════════════════════
       Marcel 29.10.2026: „Sachwert kann da raus, wo er nicht gebraucht wird". Gemessen an
       Hüllhorst (ETW, Bericht 370): vorläufiger Sachwert 273.328 € ohne Sachwertfaktor neben
       Vergleichswert 145.000 € (amtlicher Vergleichsfaktor) und Ertragswert 156.000 €.
       § 6 Abs. 1 ImmoWertV: das Verfahren nach der Art des Objekts und den Gepflogenheiten
       des Marktes. Führt ein anderes Verfahren (Ertrags- oder Vergleichswert), nennt die Wahl
       den Sachwert nicht als weiteres Verfahren und gibt es keinen Sachwertfaktor, ist der
       Sachwert reine Herstellungskostenrechnung — er erscheint nicht. Die Rechnung bleibt
       intern in `sachwert_nicht_massgeblich`. Ein marktangepasster Sachwert (amtlicher
       Faktor) bleibt immer stehen. */
    {
      const _vw = out.verfahrenswahl || {};
      const _fuehrt = _vw.verfahren || _vw.waere || null;
      const _swWeiter = Array.isArray(_vw.weitere) && _vw.weitere.indexOf('sachwert') >= 0;
      if (out.sachwert && out.sachwert.available && !out.sachwert.marktangepasst
          && (_fuehrt === 'ertragswert' || _fuehrt === 'vergleichswert') && !_swWeiter) {
        const _vName = _fuehrt === 'ertragswert' ? 'das Ertragswertverfahren' : 'das Vergleichswertverfahren';
        out.sachwert_nicht_massgeblich = out.sachwert;
        out.sachwert = { available: false, nicht_massgeblich: true, verfahren: 'Sachwertverfahren',
          grund: 'Für dieses Objekt ist ' + _vName + ' maßgeblich (§ 6 Abs. 1 ImmoWertV). Ein Sachwert ohne '
            + 'Sachwertfaktor bildet hier keinen Marktwert ab und wird nicht ausgewiesen.' };
        /* v5890 · Testreihe B Rest (03.12.2026): die Warnung des Rechenkerns („Kein Sachwertfaktor verfügbar.
           Ausgewiesen ist der vorläufige Sachwert ohne Marktanpassung …", nhk2010.js) stand weiter in den
           Hinweisen und im Profi-PDF, obwohl der Sachwert hier gerade NICHT ausgewiesen wird. Gemessen an einem
           MFH in Dresden (Bericht 687): beide Sätze nebeneinander. Der Satz gehört zum ausgewiesenen Sachwert. */
        if (Array.isArray(out.notes)) {
          for (let _i = out.notes.length - 1; _i >= 0; _i--) {
            const _n = out.notes[_i];
            if (typeof _n === 'string' && /^Kein Sachwertfaktor verfügbar\. Ausgewiesen ist der vorläufige Sachwert/.test(_n)) out.notes.splice(_i, 1);
          }
        }
      }
    }

    /* v5790 · Testreihe B (03.12.2026): ein EIGENER Sachwertfaktor beim MFH bzw. bei der Wohnung wird
       verworfen (WertParameterService.sachwertfaktor, objektart_nicht_abgeleitet). Der Hinweis dazu ging
       verloren: der Tabellenweg schrieb danach seinen eigenen Grund darüber, und beim MFH verschwindet
       der Sachwert ganz (v3043). Gemessen an fünf MFH: 1,30 / 1,45 / 1,05 eingetragen, nirgends erwähnt.
       Eine Eingabe, die nicht wirkt, wird gesagt, nicht still geschluckt. */
    {
      const _swp = p && p.sachwertfaktor_param;
      if (_swp && _swp.eigener_wert_verworfen != null && _swp.hinweis) {
        out.notes.push(_swp.hinweis);
        if (out.sachwert) out.sachwert.eigener_wert_verworfen = _swp.eigener_wert_verworfen;
      }
    }

    /* ══ v3201e · DAS STÜTZENDE VERFAHREN (Marcel 07.11.2026: „das führende Verfahren sollten wir immer
       angeben und auch das stützende") ══════════════════════════════════════════════════════════
       Steht HINTER v3043: nur ein Verfahren, das in DIESEM Bericht ausgewiesen wird. Reihenfolge nach
       der Art des Objekts: Ertragswert führt → Sachwert, sonst Vergleichswert; Sachwert führt →
       Vergleichswert, sonst Ertragswert; Vergleichswert führt → Ertragswert, sonst Sachwert. */
    if (out.verfahrenswahl && out.verfahrenswahl.verfahren) {
      const _da = {
        ertragswert: !!(out.ertragswert && out.ertragswert.available),
        sachwert: !!(out.sachwert && out.sachwert.available),
        vergleichswert: !!((out.vergleichswert_irw && out.vergleichswert_irw.verfuegbar)
          || (p.register_vergleichsfaktor && p.register_vergleichsfaktor.verfuegbar)
          || (p.amtlicher_vergleichsfaktor && p.amtlicher_vergleichsfaktor.verfuegbar && p.amtlicher_vergleichsfaktor.fuehrend !== false)),
      };
      const _folge = { ertragswert: ['sachwert', 'vergleichswert'], sachwert: ['vergleichswert', 'ertragswert'],
        vergleichswert: ['ertragswert', 'sachwert'] }[out.verfahrenswahl.verfahren] || [];
      const _st = _folge.find((k) => _da[k]) || null;
      out.verfahrenswahl.stuetzend = _st;
      if (_st) out.notes.push('Stützendes Verfahren: ' + { sachwert: 'Sachwertverfahren', ertragswert: 'Ertragswertverfahren', vergleichswert: 'Vergleichswertverfahren' }[_st] + '.');
      else {
        /* v3201f · ohne stützendes Verfahren steht der Grund dabei - keine stille Leerstelle */
        out.verfahrenswahl.stuetzend_grund = out.sachwert_nicht_massgeblich
          ? 'Der Sachwert ohne Sachwertfaktor des Gutachterausschusses bildet hier keinen Marktwert ab; ein Vergleichswert aus Kaufpreisen liegt nicht vor.'
          : 'Kein weiteres Verfahren ist für dieses Objekt mit den vorliegenden Angaben rechenbar.';
        out.notes.push('Kein stützendes Verfahren. ' + out.verfahrenswahl.stuetzend_grund);
      }
    }

    /* v3010 · Hier stand der DealPilot-Merkmalskatalog zum Zins (angepassterZins, out.zins_anpassung):
       gesetzte Gewichte, nie gerechnet. ImmoWertA kennt diesen Weg nicht, Marcel 27.10.2026 - gestrichen.
       Die Anpassung nach § 33 rechnet lib/lzs_anpassung.js mit den Koeffizienten des Ausschusses. */

    /* v1977: auch der zurueckgehaltene Satz gehoert in den Bericht. Dass
       ein Ausschuss Vergleichsfaktoren fuehrt, sie aber nur fuer die
       steuerliche Bewertung freigibt, ist selbst eine Auskunft — und
       zwar die, die dem Leser sonst fehlt: er sieht kein fuehrendes
       Verfahren und erfaehrt nicht, warum. */
    if (p.register_vergleichsfaktor) {
      out.register_vergleichsfaktor = p.register_vergleichsfaktor;
      const _rv = p.register_vergleichsfaktor;
      if (_rv.hinweis && out.notes.indexOf(_rv.hinweis) < 0) out.notes.push(_rv.hinweis);
    }

    if (p.amtlicher_vergleichsfaktor) {
      out.amtlicher_vergleichsfaktor = p.amtlicher_vergleichsfaktor;
      const _vf = p.amtlicher_vergleichsfaktor;
      if (_vf.verfuegbar && _vf.hinweis && out.notes.indexOf(_vf.hinweis) < 0) {
        out.notes.push(_vf.hinweis);
      }
    }
    if (p.amtliche_miete) {
      out.amtliche_miete = p.amtliche_miete;
      if (p.amtliche_miete.verfuegbar && rentSqm > 0) {
        const _ab = Math.round((rentSqm / p.amtliche_miete.miete_qm - 1) * 100);
        out.amtliche_miete.abweichung_pct = _ab;
        /* v2382 · Die Notiz sagt, womit der Ertragswert WIRKLICH rechnet. Hier stand fest
           „der Ertragswert folgt ihr deshalb" - auch wenn er mit der Ist-Miete rechnete (H: 10,00 €/m²). */
        const _ewA = out.ertragswert && out.ertragswert.available ? out.ertragswert : null;
        out.notes.push('Die Angebotsmiete liegt mit '
          + String(Math.round(rentSqm * 100) / 100).replace('.', ',') + ' €/m² um ' + Math.abs(_ab)
          + ' % ' + (_ab >= 0 ? 'über' : 'unter') + ' der Mietpreisübersicht des Gutachterausschusses ('
          + String(p.amtliche_miete.miete_qm).replace('.', ',') + ' €/m²); die Übersicht bildet weitgehend Bestandsmieten ab. '
          + (_ewA && _ewA.miete_qm != null
            ? 'Der Ertragswert rechnet mit ' + String(_ewA.miete_quelle || 'der angesetzten Miete').replace(/^Ist-Miete/, 'der Ist-Miete')
              + ' (' + String(Math.round(_ewA.miete_qm * 100) / 100).replace('.', ',') + ' €/m²)'
              + (_amtFuehrt ? '; der Liegenschaftszinssatz ist auf Grundlage der amtlichen Übersicht abgeleitet (§ 10 ImmoWertV)' : '') + '.'
            : ''));
      }
    }
    if (p.flaeche) {
      out.flaeche = p.flaeche;
      if (p.flaeche.hinweis && out.notes.indexOf(p.flaeche.hinweis) < 0) {
        out.notes.push(p.flaeche.hinweis);
      }
    }
    /* v1083-WRND-3 · Auch auf oberster Ebene, damit PDF und Verlauf die
     * Herkunft lesen koennen, ohne in den Sachwertblock zu greifen — der
     * fehlt bei Objektarten ohne Sachwertverfahren ganz. */
    /* v2382 · Rechnet nur der Ertragswert (ETW ohne BGF), blieb die Herkunft leer -
       die Restnutzungsdauer stand im Rechenweg, ihre Ableitung nirgends. Dieselbe
       Ableitung wie im Sachwert (eine RND fuer alle Verfahren); weicht sie von der
       des Ertragswerts ab, wird DESSEN Zahl mit ihrer Quelle genannt. */
    if (!_rndHerkunft.quelle && out.ertragswert && out.ertragswert.available
        && out.ertragswert.restnutzungsdauer_jahre != null) {
      const _ewR = Number(out.ertragswert.restnutzungsdauer_jahre);
      const _ewG = Number(out.ertragswert.gesamtnutzungsdauer_jahre) || GND_JAHRE;
      const _e = rndEinheitlich(ref, _ewG);
      if (_e && _e.quelle === 'anlage2' && Math.abs(Number(_e.rnd) - _ewR) < 0.05) {
        _rndHerkunft.gnd_jahre = _e.gnd_jahre;
        _rndMerke('anlage2', _e.grund || null, _ewR, _e.hinweis);
      } else {
        _rndHerkunft.gnd_jahre = _ewG;
        _rndMerke('geschaetzt', 'nur_ertragswert', _ewR, _SCHAETZUNG);
      }
    }
    out.restnutzungsdauer_herkunft = _rndHerkunft;
    /* v2383 · Plausibilitaet der Bauteil-Betraege (Euro-Felder mit Stueckzahl befuellt) */
    if (ref.bauteile_unplausibel) {
      const _bu = Object.keys(ref.bauteile_unplausibel).map((k) => k + ' = ' + ref.bauteile_unplausibel[k]);
      out.bauteile_unplausibel = ref.bauteile_unplausibel;
      out.notes.push('Sonstige Bauteile nicht angesetzt: ' + _bu.join(', ') + ' € ist als Herstellungskosten unplausibel '
        + '(vermutlich eine Stückzahl). Das Feld erwartet den Betrag in Euro zum Stichtag.');
    }
    out.available = true;
      const vals = [
        ['vergleichswert', _amtVgl ? _amtVgl.wert_eur : vgl],   /* v2380 */
        /* v1056-WSPR-1 · Ein vorlaeufiger Sachwert gehoert NICHT in den
         * Spread. Er ist eine Herstellungskostenrechnung; ihn gegen zwei
         * Marktwerte zu stellen misst Aepfel gegen Birnen und meldet dann
         * eine "grosse Abweichung", die keine Aussage traegt. Gemessen:
         * 46,8 Prozent allein aus diesem Vergleich. */
        ['sachwert', (out.sachwert.available && !out.sachwert.vorlaeufig)
          ? out.sachwert.value_eur : null],
        ['ertragswert', out.ertragswert.available ? out.ertragswert.value_eur : null],
      ].filter(([, v]) => v != null);
      const nums = vals.map(([, v]) => v);
      /* ══ v1971 · DIE AUSGABE NENNT IHRE BASIS ════════════════════════

         `vergleichswert_eur` heisst aus Ruecksicht auf bestehende Leser
         weiter so (Verlauf, Dropdown, gespeicherte Berichte), traegt aber
         jetzt seine Herkunft mit. Beide Oberflaechen — Bildschirm und PDF
         — beschriften danach, statt den Namen zu behaupten.

           basis: 'kaufpreise'  amtlicher Vergleichsfaktor oder
                                Immobilienrichtwert -> echter
                                Vergleichswert nach Paragraf 24
           basis: 'angebote'    Median aus Portalinseraten -> das ist
                                eine MARKTPREISINDIKATION, kein
                                Vergleichswert

         > Eine Umbenennung des FELDES waere die groessere Reparatur, aber
         > sie bricht jeden gespeicherten Bericht und das Wertanker-
         > Dropdown. Die Beschriftung ist das, was der Kunde liest — sie
         > wird korrigiert, der Schluessel bleibt. */
      /* v2380: liegt ein amtlicher Vergleichsfaktor im Anwendungsbereich vor,
         IST die Zahl der amtliche Wert; der Angebotswert bleibt daneben stehen. */
      /* v3242 · Stufe M: fuehrt der Vergleichswert aus Angebotspreisen (ETW ohne amtliche Grundlage),
         heisst die Zahl so - dieselbe Zahl, kein zweiter Abschlag. Bei EFH/ZFH/MFH bleibt sie die
         Marktpreisindikation. */
      const _vglM = !_vglKaufpreise && !!(out.verfahrenswahl && out.verfahrenswahl.verfahren === 'vergleichswert'
        && out.verfahrenswahl.basis === 'angebote');
      out.comparison = {
        vergleichswert_eur: _amtVgl ? _amtVgl.wert_eur : vgl,
        basis: _vglKaufpreise ? 'kaufpreise' : 'angebote',
        /* v2660 · E7: der Vergleichswert aus dem Immobilienrichtwert heisst so, wie er gerechnet ist */
        bezeichnung: (_amtVgl && _amtVgl.art === 'immobilienrichtwert') ? 'Vergleichswert (§ 24 ImmoWertV, Immobilienrichtwert)'
          : _vglKaufpreise ? 'Vergleichswert (amtlicher Vergleichsfaktor)'
          : _vglM ? 'Vergleichswert (' + NAME_ANGEBOT + ')'
          : 'Marktpreisindikation aus Angebotspreisen',
        basis_art: _amtVgl ? _amtVgl.art : 'angebote',
        ...(_vglM ? { stufe: STUFE_ANGEBOT, indikativ: true, fuehrend_indikativ: true,
          belastbarkeit: out.verfahrenswahl.belastbarkeit || null, weg: out.verfahrenswahl.weg_quelle || null } : {}),
        basis_hinweis: _vglM
          ? 'Angebotspreise vergleichbarer Wohnungen, abzüglich ' + String(_vglAngebot.abschlag_pct).replace('.', ',')
            + ' % Abschlag zwischen Angebots- und Kaufpreisen (' + abschlagKurz(_vglAngebot.abschlag_herkunft) + ') — keine Kaufpreise. '
            + 'Weil keine amtliche Grundlage vorliegt, als Vergleichswert indikativ angesetzt (Ausnahme von § 25 Abs. 1 ImmoWertV, Stufe M).'
          : (_amtVgl && _amtVgl.art === 'immobilienrichtwert')
          ? 'Immobilienrichtwert des Gutachterausschusses (§ 20 ImmoWertV, aus der Kaufpreissammlung), mit seinen '
            + 'Umrechnungskoeffizienten auf das Objekt angepasst (§§ 24–26 ImmoWertV): ' + _amtVgl.rechnung + '.'
          : _vglKaufpreise
          ? 'Amtlicher Vergleichsfaktor des Gutachterausschusses, abgeleitet aus der '
            + 'Kaufpreissammlung (§ 20, § 25 Abs. 1 ImmoWertV)'
            + (_amtVgl.rechnung ? ': ' + _amtVgl.rechnung : '') + '.'
          : 'Angebotspreise (Marktdurchschnitt), keine Kaufpreise — § 25 Abs. 1 '
            + 'ImmoWertV verlangt für das Vergleichswertverfahren Kaufpreise.',
        amtlicher_vergleich: _amtVgl,
        angebotswert_eur: vgl,
        sachwert_eur: out.sachwert.available ? out.sachwert.value_eur : null,
        ertragswert_eur: out.ertragswert.available ? out.ertragswert.value_eur : null,
        min_eur: nums.length ? Math.min(...nums) : null,
        max_eur: nums.length ? Math.max(...nums) : null,
        spread_pct: nums.length >= 2 && Math.min(...nums) > 0
          ? round((Math.max(...nums) / Math.min(...nums) - 1) * 100, 1) : null,
        /* v2595 · DIE DIFFERENZ MIT VORZEICHEN, BEZOGEN AUF DEN ERTRAGSWERT
           (Prompt „Vergleich der Werte"): absolut = Marktpreisindikation − Ertragswert,
           relativ = absolut / Ertragswert × 100; null ohne Ertragswert (oder 0).
           spread_pct (max/min − 1, ohne Vorzeichen) bleibt fuer bestehende Leser. */
        differenz_zum_ertragswert: differenzZumErtragswert(vgl, out.ertragswert.available ? out.ertragswert.value_eur : null),
      };
    }

    /* === v1107-WNACH - DER QUELLENNACHWEIS =============================
       Wer eine Zahl unter dl-de/by-2-0 verwendet, MUSS ihre Herkunft
       nennen. Bis hierher hing der Vermerk an jedem Registersatz und
       erschien in keinem Bericht - damit durfte keine dieser Zahlen zum
       Kunden. Betroffen waren zuletzt alle sechzehn Brandenburger Saetze
       und Aurich mit einundvierzig Kreisschluesseln.

       GENANNT WIRD NUR, WAS IN DIESEM BERICHT WIRKLICH STECKT. Eine
       Namensnennung fuer einen Ausschuss, der hier gar nicht vorkommt,
       ist genauso falsch wie eine fehlende - sie behauptet eine Herkunft.

       Entdoppelt wird ueber den Vermerkstext: fuehrt derselbe Ausschuss
       Zins UND Sachwertfaktor, steht er einmal da, mit beiden Kennzahlen. */
    const _nachweis = new Map();
    /* v1402: `jahrgang` kommt dazu — eine Namensnennung ohne Datum sagt
       zwar, WER die Zahl erhoben hat, aber nicht WANN. Bei einem älteren
       Bericht ist genau das die entscheidende Auskunft. */
    const _merke = (vermerk, kennzahl, url, lizenz, jahrgang) => {
      const t = String(vermerk || '').trim();
      if (!t) return;
      const e = _nachweis.get(t) || { vermerk: t, kennzahlen: [], url: url || null,
                                      lizenz: lizenz || null, jahrgang: jahrgang || null };
      if (e.kennzahlen.indexOf(kennzahl) < 0) e.kennzahlen.push(kennzahl);
      if (!e.url && url) e.url = url;
      if (!e.lizenz && lizenz) e.lizenz = lizenz;
      /* Führt derselbe Ausschuss zwei Kennzahlen aus verschiedenen
         Jahrgängen, gewinnt der ÄLTERE — er begrenzt die Aussagekraft des
         Eintrags, und das ist die Zahl, die der Leser wissen muss. */
      if (jahrgang && (!e.jahrgang || Number(jahrgang) < Number(e.jahrgang))) {
        e.jahrgang = jahrgang;
      }
      _nachweis.set(t, e);
    };
    if (out.sachwert && out.sachwert.marktangepasst) {
      _merke(out.sachwert.sachwertfaktor_quellenvermerk, 'Sachwertfaktor',
             out.sachwert.sachwertfaktor_quelle_url, out.sachwert.sachwertfaktor_lizenz,
             out.sachwert.sachwertfaktor_berichtsjahr);
    }
    /* v2385 · Ein Auffangwert (D) oder eine eigene Angabe (E) ist keine Registerzahl - H nannte
       „§ 256 BewG (Liegenschaftszinssatz) · Lizenz nicht hinterlegt" als Quellennachweis.
       v2401 · Ebenso die DealPilot-Formel (N): sie nennt keinen Ausschuss, also keine Namensnennung. */
    if (out.ertragswert && out.ertragswert.available
        && out.ertragswert.liegenschaftszins_pct != null
        && ['N', 'D', 'E'].indexOf(String(out.ertragswert.liegenschaftszins_stufe || '')) < 0) {
      _merke(out.ertragswert.liegenschaftszins_quellenvermerk, 'Liegenschaftszinssatz',
             out.ertragswert.liegenschaftszins_quelle_url, out.ertragswert.liegenschaftszins_lizenz,
             out.ertragswert.liegenschaftszins_berichtsjahr || null);
    }
    /* v2280 · Der Umrechnungskoeffizient fuer die Grundstuecksgroesse ist eine
       Registerzahl wie Zins und Faktor - steckt er im Bodenwert, wird er genannt. */
    const _bwAuf = p.bodenwert && p.bodenwert.flaechenaufteilung;
    if (_bwAuf && _bwAuf.koeffizient_angewandt && _bwAuf.quellenvermerk) {
      _merke(_bwAuf.quellenvermerk, 'Umrechnungskoeffizient Grundstücksgröße',
             _bwAuf.quelle_url, _bwAuf.lizenz, _bwAuf.berichtsjahr || null);
    }
    /* v2660 · E7 · Immobilienrichtwert und Umrechnungskoeffizienten, wenn der Vergleichswert gerechnet ist */
    const _vwQ = out.vergleichswert_irw;
    if (_vwQ && _vwQ.verfuegbar && _vwQ.quellennachweis) {
      _merke(_vwQ.quellennachweis, 'Immobilienrichtwert und Umrechnungskoeffizienten',
             (_vwQ.quelle && _vwQ.quelle.umrechnung_url) || null, (_vwQ.quelle && _vwQ.quelle.lizenz) || null,
             (_vwQ.quelle && _vwQ.quelle.jahrgang) || null);
    }
    /* v3008 · Der amtliche Vergleichsfaktor aus dem Register war im Nachweis nicht vertreten, obwohl
       er den Vergleichswert traegt; dazu die Daten, aus denen seine Merkmale stammen (Hamburg:
       normierter Bodenrichtwert des LGV, dl-de/by-2-0). Nur wenn er den Vergleichswert wirklich bildet. */
    const _rvQ = p.register_vergleichsfaktor;
    if (_rvQ && _rvQ.verfuegbar && out.comparison && out.comparison.basis_art === 'vergleichsfaktor_register') {
      _merke(_rvQ.quellenvermerk || _rvQ.ausschuss, 'Vergleichsfaktor', _rvQ.quelle_url || null, _rvQ.lizenz || null,
             _rvQ.stichtag ? String(_rvQ.stichtag).slice(0, 4) : null);
      for (const z of (_rvQ.quellen_zusatz || [])) _merke(z.vermerk, z.kennzahl || 'Vergleichsfaktor (Merkmal)', z.url || null, z.lizenz || null, null);
    }
    out.quellen_nachweis = Array.from(_nachweis.values());
    /* v3008a · Ein ZURUECKGEHALTENER Register-Vergleichsfaktor (Merkmal fehlt, Anpassung offen)
       stand nur im Block oben - ohne Ertrags-/Sachwert erfuhr der Leser nicht, was fehlt. */
    if (p.register_vergleichsfaktor && !out.register_vergleichsfaktor) {
      out.register_vergleichsfaktor = p.register_vergleichsfaktor;
      const _rv0 = p.register_vergleichsfaktor;
      if (_rv0.hinweis && out.notes.indexOf(_rv0.hinweis) < 0) out.notes.push(_rv0.hinweis);
    }

    /* v2382 · `assumptions` nennt, womit GERECHNET wurde. Bis hier standen die Vorgaben des
       vereinfachten EFH-Wegs (835 €/m², BGF-Faktor 1,35, Faktor 1,0, BWK 23 %, Zins 3 %) auch
       dann da, wenn NHK-Kern, Ausschuss-Quote und Registerzins rechneten. Die Vorgaben bleiben
       unter `vorgaben_vereinfacht` lesbar; die Felder oben tragen das Ergebnis oder null. */
    try {
      const _a = out.assumptions, _sw = out.sachwert || {}, _ew = out.ertragswert || {};
      _a.vorgaben_vereinfacht = { nhk_efh_bgf_eur: NHK_EFH_BGF, bgf_faktor: BGF_FAKTOR, sachwertfaktor: SACHWERTFAKTOR,
        bwk_quote: BWK_QUOTE, liegenschaftszins: LIEGENSCHAFTSZINS };
      const _vereinfacht = _sw.available && _sw.nhk_eur_qm_bgf == null;
      _a.nhk_efh_bgf_eur = _sw.available ? (_sw.nhk_eur_qm_bgf != null ? _sw.nhk_eur_qm_bgf : NHK_EFH_BGF) : null;
      _a.bgf_faktor = _vereinfacht ? BGF_FAKTOR : null;
      const _swf = _sw.sachwertfaktor; const _swfZ = (_swf && typeof _swf === 'object') ? _swf.wert : _swf;
      _a.sachwertfaktor = _sw.available ? (_swfZ != null ? _swfZ : (_sw.vorlaeufig ? null : SACHWERTFAKTOR)) : null;
      _a.gnd_jahre = _sw.available && _sw.gnd_jahre ? _sw.gnd_jahre : (_rndHerkunft.gnd_jahre || GND_JAHRE);
      _a.bwk_quote = (_ew.available && _ew.rohertrag_pa_eur > 0) ? Math.round(_ew.bwk_pa_eur / _ew.rohertrag_pa_eur * 1000) / 1000 : null;
      _a.liegenschaftszins = (_ew.available && _ew.liegenschaftszins_pct != null) ? Number(_ew.liegenschaftszins_pct) / 100 : null;
      if (_ew.available && _ew.liegenschaftszins_pct != null) _a.liegenschaftszins_pct_effektiv = Number(_ew.liegenschaftszins_pct);
      if (_ew.available) _a.liegenschaftszins_stufe = _ew.liegenschaftszins_stufe || _a.liegenschaftszins_stufe;
    } catch (e) { /* die Fussnote darf den Bericht nie kippen */ }

    return out;

  },
};
