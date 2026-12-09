#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   DealPilot · tools/wertermittlung-pruefen.mjs · v2580 · v2595 · v2600 · v2790 · v2800
   v3322: B66 - aufgeteilt: Vergleichswert je Einheit fuehrt (aufteilerRechnen gegen Hand-Rechnung), Ertragswert stuetzt.
   v3265: B63 - MFH aufgeteilt: Wert je Wohnung aus dem Angebotsniveau des letzten Abrufs (derselbe Kern, mit Abschlag), Name des fuehrenden Verfahrens.
   v3242: B60 - ETW ohne amtliche Grundlage: Vergleichswert aus Angebotspreisen fuehrt (Stufe M), amtlich geht vor, MFH/ZFH unveraendert.
   v2854: Sanierungsstau in den Potenzial-Stufen nicht doppelt (B54, PotenzialService geladen).
   v2825: GEW - Einheit ohne Nutzungsart wird nachgefragt (B53 angepasst).
   v2824: Gewerbe-/Industriegebaeude (GEW) mit Einheiten, Kette Mapper -> Kern (B53).
   v2820: Abnahme v2800 an der ganzen Kette Formular-Liste -> Mapper -> Kern (B52).
   v2800: Wohnungen im Wohn-/Geschaeftshaus je Mietverhaeltnis (B49-B51), Ort der Nutzungsart-Nachfrage (B48).
   v2790: Marcels sieben Entscheidungen vom 22.10.2026 (B43-B48, A-E6 Reinertragsdifferenz aus der Tabelle des Musters).
   v2600: E1 Band am Satz des Ausschusses (Anker ± 20 %), E2 Mietabweichung als boG
   (A-E6 Anlage 3 Beispiel 1, B13-B15), E3 Leerstand mit/ohne Abzug (B4, B16), E4
   Spanne der DealPilot-Formel (B17), E10 negativer Gebaeudereinertrag (A-E5 jetzt
   echte Pruefung), Prompt-Test 8 Doppelzaehlung (B8b). Ebene C rechnet mit den
   Modellansaetzen des verwendeten Registersatzes (wie ReportOrchestrator seit v2595).
   v2595: B6/B7 auf comparison.differenz_zum_ertragswert (Soll in der Falldatei,
   mit dem Wert davor), B4b/B10i als Pruefung statt Befund, B10j/B10k Sachwert
   ohne Bodenwert, B12 Modellpruefung des Liegenschaftszinses (lib/modellpruefung.js).

   Prueft die Wertermittlung des Marktberichts am ECHTEN Rechenkern:
     marktbericht/backend/src/services/ErtragswertService.js
     marktbericht/backend/src/services/CrossCheckService.js
     marktbericht/backend/src/services/ValuationService.js (nur geladen)
     marktbericht/backend/src/lib/immowertv.js, lib/nhk2010.js, lib/nrw_modell.js
   ohne Datenbank und ohne Netz. Falldatei: tools/wertermittlung-faelle.json

     Ebene A  amtliche Anwendungsbeispiele (EW-RL, VW-RL, ImmoWertA, Anlage 4)
              Massstab ist das Dokument, Toleranz die Rundung des Dokuments.
     Ebene B  Testfaelle 1-11 aus Dateien/DealPilot_ImmoWertV_Claude_Prompt.md.
              Wo der Code bewusst anders entscheidet: IST pruefen, als
              "Entscheidung offen" melden, kein Rot.
     Ebene C  Regression der Demo-Objekte: eingefrorene Eingaben von
              CrossCheckService.compute (Erfassung auf Staging, 21.10.2026),
              eingefrorene Sollwerte.

   Die Uhr steht auf dem 21.10.2026 (Stichtagsjahr 2026), sonst rechnete
   Ebene C im Januar mit neuen Bewirtschaftungskosten.

   Aufruf:  node tools/wertermittlung-pruefen.mjs            kurz (<= 40 Zeilen)
            node tools/wertermittlung-pruefen.mjs --alle     jeder Wert
            node tools/wertermittlung-pruefen.mjs --einfrieren=<fang.json>
                 schreibt Ebene C neu (nur nach einer bewussten Aenderung!)
   RC=0 sauber, RC=1 mindestens ein Rot, RC=2 Pruefer kaputt.
   ══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as nodeModule from 'node:module';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(WURZEL, 'marktbericht/backend/src');
const FALLDATEI = path.join(WURZEL, 'tools/wertermittlung-faelle.json');
const ALLE = process.argv.includes('--alle');
const EINFRIEREN = (process.argv.find((a) => a.startsWith('--einfrieren=')) || '').split('=')[1] || null;

/* ── feste Uhr ─────────────────────────────────────────────────────── */
const FEST = Date.parse('2026-10-21T12:00:00Z');
const _Date = Date;
class FesteUhr extends _Date {
  constructor(...a) { if (a.length) super(...a); else super(FEST); }
  static now() { return FEST; }
}
globalThis.Date = FesteUhr;

/* ── 'pg' ohne node_modules: ValuationService zieht ueber
   WertParameterService lib/db.js nach. Ein Pool, der nie verbindet. ── */
let pgGestellt = false;
if (typeof nodeModule.registerHooks === 'function') {
  nodeModule.registerHooks({
    resolve(spec, ctx, next) {
      if (spec === 'pg') {
        pgGestellt = true;
        return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(
          'class Pool { constructor() {} query() { return Promise.reject(new Error("offline: keine Datenbank im Pruefer")); } on() {} end() {} }\n'
          + 'export default { Pool };') };
      }
      return next(spec, ctx);
    },
  });
}

const geladen = [];
const lade = async (rel) => {
  const voll = path.join(SRC, rel);
  if (!fs.existsSync(voll)) throw new Error('fehlt: ' + rel);
  const m = await import(pathToFileURL(voll).href);
  geladen.push(rel);
  return m;
};
let IW, NHK, NRW, EWS, CCS, VS = null, vsGrund = '';
try {
  IW = await lade('lib/immowertv.js');
  NHK = await lade('lib/nhk2010.js');
  NRW = await lade('lib/nrw_modell.js');
  EWS = (await lade('services/ErtragswertService.js')).ErtragswertService;
  CCS = await lade('services/CrossCheckService.js');
} catch (e) { console.log('PRUEFER KAPUTT: ' + e.message); process.exit(2); }
try { VS = (await lade('services/ValuationService.js')).ValuationService; }
catch (e) { vsGrund = e.message.slice(0, 60); }

/* Zaehler: welche echte Funktion wie oft gerufen wurde */
const ruf = {};
const zaehle = (name, fn) => (...a) => { ruf[name] = (ruf[name] || 0) + 1; return fn(...a); };
const ertragswert = zaehle('ErtragswertService.ertragswert', EWS.ertragswert.bind(EWS));
const bodenwert = zaehle('ErtragswertService.bodenwert', EWS.bodenwert.bind(EWS));
const compute = zaehle('CrossCheckService.compute', CCS.CrossCheckService.compute.bind(CCS.CrossCheckService));
const mieteNachBand = zaehle('mieteNachBand', CCS.mieteNachBand);
const barwertfaktor = zaehle('barwertfaktor', IW.barwertfaktor);
const abzinsungsfaktor = zaehle('abzinsungsfaktor', IW.abzinsungsfaktor);
const barwertAbweichungen = zaehle('barwertAbweichungen', IW.barwertAbweichungen);
const barwertAbweichung = zaehle('barwertAbweichung', IW.barwertAbweichung);
const bwkAnsaetze = zaehle('bwkAnsaetze', IW.bwkAnsaetze);
const sachwert = zaehle('nhk2010.sachwert', NHK.sachwert);
const gewogenerKennwert = zaehle('gewogenerKennwert', NHK.gewogenerKennwert);
const nhkKennwert = zaehle('nhkKennwert', NHK.nhkKennwert);
const nrwBwk = zaehle('nrw_modell.bewirtschaftungskosten', NRW.bewirtschaftungskosten);

const F = JSON.parse(fs.readFileSync(FALLDATEI, 'utf8'));

/* ── Buchfuehrung ─────────────────────────────────────────────────── */
const E = { A: { faelle: 0, werte: 0, rot: 0, offen: 0 }, B: { faelle: 0, werte: 0, rot: 0, offen: 0 }, C: { faelle: 0, werte: 0, rot: 0, offen: 0 } };
const rotListe = [], offenListe = [], hinweise = [], detail = [];
const eur = (v) => (v == null ? 'kein Wert' : (typeof v === 'number' ? v.toLocaleString('de-DE', { maximumFractionDigits: 4 }) : String(v)));
function wert(eb, id, was, ist, soll, tol = 0) {
  E[eb].werte++;
  const ok = (soll === null) ? (ist === null || ist === undefined)
    : (typeof soll === 'number' && typeof ist === 'number' && Math.abs(ist - soll) <= tol + 1e-9);
  detail.push((ok ? '  ok   ' : '  ROT  ') + id + ' ' + was + ': ist ' + eur(ist) + ', soll ' + eur(soll) + (tol ? ' (±' + tol + ')' : ''));
  if (!ok) { E[eb].rot++; rotListe.push(id + ' ' + was + ': ist ' + eur(ist) + ', soll ' + eur(soll) + (tol ? ' ±' + tol : '')); }
  return ok;
}
function pruefe(eb, id, was, ok, text) {
  E[eb].werte++;
  detail.push((ok ? '  ok   ' : '  ROT  ') + id + ' ' + was + (text ? ' — ' + text : ''));
  if (!ok) { E[eb].rot++; rotListe.push(id + ' ' + was + (text ? ': ' + text : '')); }
  return ok;
}
function offen(eb, id, text) { E[eb].offen++; offenListe.push(id + ' ' + text); detail.push('  OFFEN ' + id + ' ' + text); }
const dezimalen = (x) => { const s = String(x); return s.includes('.') ? s.split('.')[1].length : 0; };
const zeile = (k, re) => { const z = (k.staffel || []).find((s) => re.test(s.pos)); return z ? z.wert : undefined; };
const klon = (x) => JSON.parse(JSON.stringify(x));

/* Standard-Eingabe fuer Faelle, die nur Rohertrag/BWK/Zins/RND kennen */
const einManuell = (e, fr = {}) => ({
  objektart: e.objektart || 'mfh', baujahr: 2000, baustatus: 'bestand', wohnflaeche_qm: 100, anzahl_we: 1,
  stichtag_jahr: 2026, miete_markt_jahr: e.rohertrag ?? fr.rohertrag, bwk_modus: 'manuell',
  bwk_gesamt_jahr: e.bwk ?? fr.bwk, lzs_pct: e.lzs_pct, lzs_stufe: 'A', rnd_jahre: e.rnd_jahre,
  bog_eur: e.bog_eur || null, bog_grund: e.bog_eur ? 'Anwendungsbeispiel' : null,
});
const bwEinfach = (eur_, teil = 0) => bodenwert(teil > 0
  ? { flaeche_qm: 1, brw_sqm: eur_, groessenanpassung: { verfuegbar: true, gruen_qm: 1, wert_eur: eur_ + teil,
      koeffizient_angewandt: false, bauland_qm: 1, bodenwert_eur_qm: eur_, wert_bauland_eur: eur_,
      quelle_art: 'eigene Angabe', gruen_eur_qm: teil, wert_gruen_eur: teil, rentierlich: false,
      hinweis: 'selbstständig nutzbare Teilfläche' } }
  : { flaeche_qm: 1, brw_sqm: eur_ });

/* ══ EBENE A ═════════════════════════════════════════════════════════ */
for (const f of F.ebene_a) {
  E.A.faelle++;
  const id = f.id, s = f.soll || {}, t = f.toleranz || {}, e = f.eingabe || {}, fr = f.eingabe_frei || {};
  try {
    if (f.art === 'ertragswert') {
      const k = ertragswert(einManuell(e, fr), bwEinfach(e.bodenwert, e.teilflaeche_eur || 0));
      if (f.status === 'entscheidung_offen') {
        const ist = k.wert_ungerundet ?? null;
        if (pruefe('A', id, 'IST wie eingefroren', ist === f.ist_erwartet.ertragswert_ungerundet,
          'ist ' + eur(ist) + ', eingefroren ' + eur(f.ist_erwartet.ertragswert_ungerundet))) {
          offen('A', id, '(' + f.quelle + ') Dokument ' + eur(s.summe) + ' / ' + eur(s.ertragswert) + ', Kern ' + eur(ist) + ' — ' + f.titel);
        }
        continue;
      }
      if (s.reinertrag != null) wert('A', id, 'Reinertrag', zeile(k, /^= Reinertrag/), s.reinertrag, t.euro);
      if (s.bodenwertverzinsung != null) { const v = zeile(k, /Bodenwertverzinsung/); wert('A', id, 'Bodenwertverzinsung', v == null ? v : Math.abs(v), s.bodenwertverzinsung, t.euro); }
      if (s.gebaeudereinertrag != null) wert('A', id, 'Gebäudereinertrag', zeile(k, /^= Gebäudereinertrag/), s.gebaeudereinertrag, t.euro);
      if (s.barwertfaktor != null) wert('A', id, 'Barwertfaktor', k.barwertfaktor, s.barwertfaktor, 0.5 * 10 ** -dezimalen(s.barwertfaktor));
      if (s.gebaeudeertragswert != null) wert('A', id, 'Gebäudeertragswert', zeile(k, /^= Gebäudeertragswert/), s.gebaeudeertragswert, t.euro);
      if (s.vorlaeufiger_ertragswert != null) wert('A', id, 'vorläufiger Ertragswert', zeile(k, /^= vorläufiger Ertragswert/) - (e.teilflaeche_eur || 0), s.vorlaeufiger_ertragswert, t.euro);
      if (s.summe != null) wert('A', id, 'Summe vor Rundung', k.wert_ungerundet, s.summe, t.euro);
      if (s.ertragswert != null) wert('A', id, 'Ertragswert gerundet', k.wert, s.ertragswert, t.rundung_dokument || 0);
      if (s.liquidationshinweis_bodenwert != null) wert('A', id, 'Bodenwert als Liquidationshinweis daneben',
        k.liquidationshinweis ? k.liquidationshinweis.bodenwert_eur : null, s.liquidationshinweis_bodenwert, 0);
    } else if (f.art === 'bog_barwert') {
      /* v2600 · E2 · der Mehrertrag je Jahr abgezinst mit dem Liegenschaftszins (EW-RL Nr. 11.1) */
      const b = barwertAbweichungen(e.differenzen, e.lzs_pct);
      wert('A', id, 'Barwert der Abweichung (Summe der abgezinsten Jahre)', b, s.summe, t.euro);
      /* v2790 · Punkt 2: die Abweichung als REINERTRAGSdifferenz aus den Spalten Rohertrag und
         Bewirtschaftungskosten des Musters (BWK in jedem Jahr 34.800 €) - echte Funktion */
      if (Array.isArray(e.rohertraege_vertrag)) {
        const dR = IW.reinertragsDifferenzen(e.rohertraege_vertrag, e.rohertrag_markt, e.bwk_jahr);
        pruefe('A', id, 'Reinertragsdifferenz je Jahr = Spalte „Abweichung zum marktüblichen Reinertrag" (BWK gleich)',
          !!dR && dR.length === e.differenzen.length && dR.every((x, i) => Math.abs(x - e.differenzen[i]) < 0.005), JSON.stringify(dR));
        wert('A', id, 'Barwert aus der Reinertragsdifferenz', barwertAbweichungen(dR, e.lzs_pct), s.summe, t.euro);
      }
      wert('A', id, 'boG gerundet (Dokument)', b == null ? null : Math.round(b / t.rundung_dokument) * t.rundung_dokument, s.bog, 0);
      const kB = ertragswert(Object.assign(einManuell(fr.ertragswert), { bog_posten: [{ pos: 'besonderes objektspezifisches Merkmal: Mietabweichung', wert: s.bog }] }), bwEinfach(fr.ertragswert.bodenwert));
      wert('A', id, 'Ertragswert mit boG-Zeile (Summe vor Rundung)', kB.wert_ungerundet, s.ertragswert_summe, t.euro);
    } else if (f.art === 'faktoren') {
      for (const [p, n, soll] of f.barwertfaktor || []) wert('A', id, 'Barwertfaktor ' + p + ' %/' + n + ' J', barwertfaktor(p, n), soll, 0.5 * 10 ** -dezimalen(soll));
      for (const [p, n, soll] of f.abzinsungsfaktor || []) wert('A', id, 'Abzinsungsfaktor ' + p + ' %/' + n + ' J', abzinsungsfaktor(p, n), soll, 0.5 * 10 ** -Math.max(dezimalen(soll), 3));
    } else if (f.art === 'vereinfacht') {
      /* Der Kern rechnet § 29 nicht selbst (mit Bodenwert rechnet er § 28, ohne
         keinen Wert). Geprueft werden seine Faktoren in der Formel des § 29. */
      const kf = barwertfaktor(e.lzs_pct, e.rnd_jahre), af = abzinsungsfaktor(e.lzs_pct, e.rnd_jahre);
      const br = Math.round(e.reinertrag * kf), bwa = Math.round(e.bodenwert * af);
      wert('A', id, 'Barwert des Reinertrags (§ 29 Nr. 1)', br, s.barwert_reinertrag, t.euro);
      wert('A', id, 'abgezinster Bodenwert (§ 29 Nr. 2)', bwa, s.bodenwert_abgezinst, t.euro);
      wert('A', id, 'vorläufiger Ertragswert § 29', br + bwa, s.vorlaeufiger_ertragswert, t.euro);
      /* v2770 · und der Kern selbst (out.vereinfacht, Gegenrechnung neben § 28) */
      const kV = ertragswert(einManuell({ rohertrag: e.reinertrag + 1, bwk: 1, lzs_pct: e.lzs_pct, rnd_jahre: e.rnd_jahre }), bwEinfach(e.bodenwert));
      const v29 = kV.vereinfacht || {};
      wert('A', id, 'Kern § 29: Barwert des Reinertrags', v29.barwert_reinertrag_eur ?? null, s.barwert_reinertrag, t.euro);
      wert('A', id, 'Kern § 29: abgezinster Bodenwert', v29.bodenwert_abgezinst_eur ?? null, s.bodenwert_abgezinst, t.euro);
      wert('A', id, 'Kern § 29: vorläufiger Ertragswert', v29.vorlaeufiger_ertragswert_eur ?? null, s.vorlaeufiger_ertragswert, t.euro);
    } else if (f.art === 'bwk_anlage3') {
      const k = ertragswert({ objektart: e.objektart, baujahr: 2000, wohnflaeche_qm: e.wohnflaeche_qm, anzahl_we: 1,
        stichtag_jahr: e.stichtag_jahr, miete_markt_jahr: e.rohertrag, bwk_modus: 'normiert',
        lzs_pct: fr.lzs_pct, lzs_stufe: 'A', rnd_jahre: fr.rnd_jahre }, bwEinfach(fr.bodenwert));
      wert('A', id, 'Verwaltungskosten', zeile(k, /^Verwaltungskosten/), s.verwaltung, t.euro);
      wert('A', id, 'Instandhaltung', zeile(k, /^Instandhaltung/), s.instandhaltung, t.euro);
      wert('A', id, 'Mietausfallwagnis', zeile(k, /^Mietausfallwagnis/), s.mietausfall, t.euro);
      const b = zeile(k, /^− Bewirtschaftungskosten/);
      wert('A', id, 'Bewirtschaftungskosten', b == null ? b : Math.abs(b), s.bwk, t.euro);
    } else if (f.art === 'bwk_jahr') {
      wert('A', id, e.feld + ' ' + e.stichtag_jahr, bwkAnsaetze(e.stichtag_jahr).werte[e.feld], s.wert, 0);
    } else if (f.art === 'bwk_nrw') {
      const w = nrwBwk({ rohertrag_eur: e.rohertrag, wohnflaeche_qm: e.wohnflaeche_qm, ist_eigentumswohnung: false, wohneinheiten: 1, stichtag_jahr: e.stichtag_jahr });
      const etw = nrwBwk({ rohertrag_eur: e.rohertrag, wohnflaeche_qm: e.wohnflaeche_qm, ist_eigentumswohnung: true, wohneinheiten: 1, stichtag_jahr: e.stichtag_jahr });
      wert('A', id, 'Verwaltung je Wohnung', w.posten[0].wert, s.verwaltung_we, 0);
      wert('A', id, 'Verwaltung je ETW', etw.posten[0].wert, s.verwaltung_etw, 0);
      wert('A', id, 'Instandhaltung je m²', w.posten[1].wert / e.wohnflaeche_qm, s.instandhaltung_qm, 0.05);
      wert('A', id, 'Mietausfallwagnis %', w.posten[2].wert / e.rohertrag * 100, s.mietausfall_pct, 0.001);
    } else if (f.art === 'kennwert_gewogen') {
      const g = gewogenerKennwert(e.typ, e.ausstattung);
      wert('A', id, 'gewogener Kostenkennwert', g.verfuegbar ? g.kennwert_eur_qm : null, s.kennwert_eur_qm, 0);
    } else if (f.art === 'kennwert_tabelle') {
      s.stufen.forEach((soll, i) => wert('A', id, 'Typ ' + e.typ + ' Stufe ' + (i + 1), nhkKennwert(e.typ, null, i + 1), soll, 0));
    } else if (f.art === 'sachwert_marktanpassung') {
      const sw = sachwert({ nhk_typ: '1.01', standardstufe: 3, bgf_direkt: e.gebaeude_sachwert / 835, baupreisindex: 1,
        gnd_jahre: 80, rnd_jahre: 80, bom_eur: e.bom_eur, bom_grund: 'Anwendungsbeispiel' },
        { vollstaendig: true, wert: e.bodenwert }, { wert: e.sachwertfaktor });
      wert('A', id, 'Gebäudesachwert (Ausgangsgröße)', sw.gebaeude_sachwert_eur ?? null, e.gebaeude_sachwert, t.euro);
      wert('A', id, 'vorläufiger Sachwert', sw.vorlaeufiger_sachwert_eur ?? null, s.vorlaeufiger_sachwert, t.euro);
      wert('A', id, 'marktangepasster Sachwert', zeile(sw, /^= marktangepasster Sachwert/) ?? null, s.marktangepasst, t.euro);
      wert('A', id, 'Sachwert nach boG', sw.wert, s.summe, t.euro);
      wert('A', id, 'Sachwert gerundet (Dokument)', sw.wert, s.sachwert, t.rundung_dokument);
    } else {
      pruefe('A', id, 'unbekannte Art ' + f.art, false);
    }
  } catch (err) { pruefe('A', id, 'Lauf', false, 'Ausnahme: ' + err.message); }
}

/* ══ EBENE A · VERGLEICHSFAKTOR-MERKMALE UND W1 (v3008) ═════════════════
   Konstanz ETW (vgf-bw-konstanz-2026.json): das Dokument druckt KEIN
   Anwendungsbeispiel - Pruefmassstab sind die Tabellenpunkte selbst (Normprobe
   an Eckwerten, Klassengrenzen und leeren Zellen; die Tabelle interpoliert nicht,
   sie ist ein Beschluss je Zelle). Dazu W1: kein Vergleichswert mit fehlender
   Anpassung (§ 26 Abs. 1, § 9 Abs. 1 S. 3 ImmoWertV), am echten OGA-BB-Satz. */
try {
  const GAA = await lade('lib/gutachterausschuss.js');
  const vf = (x) => GAA.vergleichsfaktor({ ags: '08335043', objektart: 'etw', wohnflaeche: 80, baujahr: 1985, zimmer: 3, ...x });
  const id = 'A-VGF-KN';
  offen('A', id, 'Konstanz: kein amtliches Anwendungsbeispiel im Dokument - Normprobe an Tabellenpunkten (S. 49)');
  let r = vf({ vgf_wohnlage: 'gute', vgf_ausstattung: 'mittel' });
  wert('A', id + '1', 'gute · 1970-1989 · mittel (Tabelle 4.800)', r.wert ?? null, 4800);
  wert('A', id + '1', 'Objektwert 80 m²', r.objektwert ?? null, 384000);
  pruefe('A', id + '1', 'Rechenweg nennt eigene Angabe', /eigene Angabe nach Lagekarte des Gutachterausschusses/.test(r.rechenweg || ''), r.rechenweg);
  wert('A', id + '2', 'Eckwert bevorzugte · 2001-2023 · stark gehoben', vf({ baujahr: 2023, vgf_wohnlage: 'bevorzugte', vgf_ausstattung: 'stark gehoben' }).wert ?? null, 13200);
  wert('A', id + '2', 'Eckwert mäßige · vor 1935 · mittel', vf({ baujahr: 1900, vgf_wohnlage: 'mäßige', vgf_ausstattung: 'mittel' }).wert ?? null, 4300);
  wert('A', id + '3', 'Klassengrenze Bj 1934 (vor 1935, gute mittel)', vf({ baujahr: 1934, vgf_wohnlage: 'gute', vgf_ausstattung: 'mittel' }).wert ?? null, 5700);
  wert('A', id + '3', 'Klassengrenze Bj 1935 (1935-1969, keine Interpolation)', vf({ baujahr: 1935, vgf_wohnlage: 'gute', vgf_ausstattung: 'mittel' }).wert ?? null, 5000);
  wert('A', id + '4', 'Lageklasse 2,0 -> gute', vf({ lageklasse_brw: 2.0, vgf_ausstattung: 'mittel' }).wert ?? null, 4800);
  wert('A', id + '4', 'Lageklasse 1,9 -> bevorzugte', vf({ lageklasse_brw: 1.9, vgf_ausstattung: 'mittel' }).wert ?? null, 7000);
  wert('A', id + '4', 'Lageklasse 3,9 -> mittlere', vf({ lageklasse_brw: 3.9, vgf_ausstattung: 'mittel' }).wert ?? null, 4300);
  wert('A', id + '4', 'Lageklasse 4,0 -> mäßige', vf({ lageklasse_brw: 4.0, vgf_ausstattung: 'mittel' }).wert ?? null, 2600);
  wert('A', id + '5', 'linksrheinisch (Altstadt, LK 1,0) -> gute', vf({ lageklasse_brw: 1.0, ortsteil_brw: 'Altstadt', vgf_ausstattung: 'mittel' }).wert ?? null, 4800);
  wert('A', id + '5', 'eigene Angabe schlägt Ableitung (Seesicht)', vf({ lageklasse_brw: 1.0, ortsteil_brw: 'Altstadt', vgf_wohnlage: 'bevorzugte', vgf_ausstattung: 'mittel' }).wert ?? null, 7000);
  r = vf({});
  pruefe('A', id + '6', 'ohne Wohnlage/Ausstattung: merkmal_fehlt mit beiden Feldern', r.grund === 'merkmal_fehlt'
    && (r.fehlende_merkmale || []).map((m) => m.feld).join(',') === 'vgf_wohnlage,vgf_ausstattung', r.grund + ' ' + (r.fehlende_merkmale || []).map((m) => m.feld));
  pruefe('A', id + '6', 'Klassen kommen aus dem Satz', ((r.fehlende_merkmale || [])[0] || {}).klassen?.join('|') === 'bevorzugte|gute|mittlere|mäßige');
  pruefe('A', id + '7', '2 Zimmer: ausserhalb des Geltungsbereichs', vf({ zimmer: 2, vgf_wohnlage: 'gute', vgf_ausstattung: 'mittel' }).grund === 'ausserhalb_des_geltungsbereichs');
  pruefe('A', id + '7', 'Bj 2024: nicht extrapoliert', vf({ baujahr: 2024, vgf_wohnlage: 'gute', vgf_ausstattung: 'mittel' }).verfuegbar === false);
  pruefe('A', id + '8', 'leere Zelle (mittlere · 1970-1989 · gehoben) ohne Nachbarwert', vf({ vgf_wohnlage: 'mittlere', vgf_ausstattung: 'gehoben' }).grund === 'zelle_leer');
  pruefe('A', id + '8', 'Klasse einfach: kein Beschluss', vf({ vgf_wohnlage: 'gute', vgf_ausstattung: 'einfach' }).grund === 'zelle_leer');
  pruefe('A', id + '8', 'falscher Klassenname wird nicht unscharf zugeordnet', vf({ vgf_wohnlage: 'gut', vgf_ausstattung: 'mittel' }).verfuegbar === false);
  pruefe('A', id + '9', 'Vorrang: Wertsatz vor der Sperre in vgf-bw-2026.json', vf({}).grund !== 'gesperrt');
  /* v3011 · W4 · ohne amtlichen Index: Stand des Ausschusses im Rechenweg, keine Fortschreibung */
  pruefe('A', 'A-W4', 'Konstanz: Rechenweg nennt Stand 01/2026, nicht fortgeschrieben', /Stand des Ausschusses: 01\/2026, nicht auf den Stichtag fortgeschrieben \(kein amtlicher Index\)/.test(vf({ vgf_wohnlage: 'gute', vgf_ausstattung: 'mittel' }).rechenweg || ''));
  pruefe('A', 'A-W4', 'Konstanz: Wert bleibt der Beschluss (keine Hochrechnung)', vf({ vgf_wohnlage: 'gute', vgf_ausstattung: 'mittel' }).wert === 4800);

  /* W1 am Oberen Gutachterausschuss Brandenburg: Standardstufe fehlt -> kein Wert. */
  const bb = JSON.parse(fs.readFileSync(path.join(SRC, 'lib/register/vgf-bb-oga-2025.json'), 'utf8'))
    .filter((s) => s.formel && s.formel.form && s.vollstaendig !== false);
  const efh = { objektart: 'efh', brw: 100, brw_eur_qm: 100, wohnflaeche: 140, flaeche: 600, baujahr: 1985, rnd: 40,
    standardstufe: 3, unterkellerung_pct: 100, stellplaetze: 2 };
  const voll = bb.filter((s) => (s.korrekturen || []).some((k) => k.feld === 'stellplaetze')).map((s) => ({ s, r: GAA.vergleichsfaktor({ ...efh, ags: s.ags, zweig: s.zweig }) })).find((x) => x.r.verfuegbar);
  /* v3931 · Seit 20.11.2026 sind alle 94 OGA-BB-Vergleichsfaktoren genehmigungspflichtige Sperren (Heft ohne
     Lizenz, Impressum verbietet Verwendung ohne Zustimmung; Marcel: „erst anfragen“). Solange das so ist, prüft
     A-W1 die SPERRE; die Logik „merkmal_fehlt“ bleibt über A-W1d (Hamburg) und A-VGF (Konstanz) abgedeckt.
     Kommt die Zustimmung, formel_vorgemerkt zurück nach formel - dann laufen A-W1a-c wieder von selbst. */
  const bbAlle = JSON.parse(fs.readFileSync(path.join(SRC, 'lib/register/vgf-bb-oga-2025.json'), 'utf8'));
  const bbGesperrt = bbAlle.length > 0 && bbAlle.every((s) => s.vollstaendig === false && s.zugang === 'genehmigungspflichtig' && !s.formel && s.formel_vorgemerkt);
  if (!voll && bbGesperrt) {
    const probe = GAA.vergleichsfaktor({ ...efh, ags: bbAlle[0].ags, zweig: bbAlle[0].zweig });
    pruefe('A', 'A-W1', 'OGA BB: alle ' + bbAlle.length + ' Sätze genehmigungspflichtige Sperre ohne Formel, Formel vorgemerkt', true);
    pruefe('A', 'A-W1', 'OGA BB ' + bbAlle[0].ags + ': Kern liefert keinen Wert', probe.verfuegbar === false, probe.grund);
    offen('A', 'A-W1a-c', 'OGA BB gesperrt bis zur Zustimmung des Ausschusses (Anfrage 20.11.2026) - Normobjekt-Prüfung ruht');
  } else if (!voll) pruefe('A', 'A-W1', 'OGA BB: ein Satz rechnet am Normobjekt', false);
  else {
    const ohne = GAA.vergleichsfaktor({ ...efh, standardstufe: null, ags: voll.s.ags, zweig: voll.s.zweig });
    pruefe('A', 'A-W1a', 'OGA BB ' + voll.s.ags + ': ohne Standardstufe kein Wert (merkmal_fehlt)', ohne.verfuegbar === false && ohne.grund === 'merkmal_fehlt', ohne.grund);
    pruefe('A', 'A-W1a', 'Rechenweg-Zeile nennt die offene Anpassung', /Standardstufe/.test(ohne.rechenweg || '') && /kein Wert/.test(ohne.rechenweg || ''), ohne.rechenweg);
    const aus = GAA.vergleichsfaktor({ ...efh, unterkellerung_pct: 120, ags: voll.s.ags, zweig: voll.s.zweig });
    pruefe('A', 'A-W1b', 'Merkmal ausserhalb der Anpassungstabelle: nicht auf Norm gesetzt', aus.verfuegbar === false, aus.grund);
    const st = GAA.vergleichsfaktor({ ...efh, stellplaetze: 0, ags: voll.s.ags, zweig: voll.s.zweig });
    pruefe('A', 'A-W1b', '0 Stellplätze (Tabelle ab 1): kein stiller Randwert', st.verfuegbar === false, st.grund);
    pruefe('A', 'A-W1c', 'Bezugsgröße ist eine Art (wohnflaeche), keine Zahl', voll.r.bezugsgroesse === 'wohnflaeche' && voll.r.bezugsflaeche_qm === 140, String(voll.r.bezugsgroesse));
  }
  /* v3008b · W1 auch beim Sachwertfaktor: Hamburg fuehrt 19 Korrekturen, DealPilot erfasst u. a.
     Ecklage, Einbaukueche, Fussbodenheizung nicht -> kein Faktor, sondern Merkmal fehlt. */
  const hh = GAA.sachwertfaktor({ ags: '02000000', objektart: 'efh', sachwert_eur: 600000, bodenwert_eur: 360000, rnd_jahre: 40,
    grundstuecksflaeche_qm: 600, wohnflaeche_qm: 120, baujahr: 1985, mod_punkte: 4 });
  pruefe('A', 'A-W1d', 'Sachwertfaktor Hamburg mit fehlenden Merkmalen: kein Wert (merkmal_fehlt)', hh.verfuegbar === false && hh.grund === 'merkmal_fehlt' && hh.faktor_ohne_anpassung != null, hh.grund);
  pruefe('A', 'A-W1d', 'Bodenwertanteil aus Bodenwert/Sachwert gerechnet, nicht als fehlend gemeldet', !(hh.korrekturen_offen || []).some((z) => z.feld === 'bodenwertanteil'));
} catch (err) { pruefe('A', 'A-VGF', 'Lauf', false, 'Ausnahme: ' + err.message); }

/* ══ EBENE B ═════════════════════════════════════════════════════════ */
const C = F.ebene_c || { faelle: {} };
/* v2600 · Die eingefrorenen Argumente (Erfassung vor v2595) fuehren lzs_modellansaetze noch
   nicht. Der ReportOrchestrator reicht seit v2595 die Modellansaetze DES Satzes durch, dessen
   Zins der Ertragswert nutzt (nur aus dem Register, nicht ausserhalb der Geltung). Der Pruefer
   holt sie aus der ECHTEN Registerdatei - gleiche AGS, gleicher Zweig, gleiches Berichtsjahr,
   genau ein Treffer -, sonst bleibt das Feld leer. Nichts abgeschrieben. */
const REG = (() => {
  const d = path.join(SRC, 'lib/register'), alle = [];
  for (const f of fs.readdirSync(d)) {
    if (!f.endsWith('.json')) continue;
    let j; try { j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); } catch (e) { continue; }
    for (const s of (Array.isArray(j) ? j : (j.saetze || []))) if (s && s.kennzahl === 'liegenschaftszinssatz') alle.push(s);
  }
  return alle;
})();
const satzFuer = (p) => {
  if (!p || !p.lzs_aus_register || (p.lzs_rueckfrage && p.lzs_rueckfrage.grund === 'ausserhalb_geltung')) return null;
  const ags = String(p.ags || '');
  const h = REG.filter((s) => s.ags && (ags === String(s.ags) || ags.startsWith(String(s.ags))) && s.zweig === p.lzs_zweig
    && Number(s.berichtsjahr) === Number(p.lzs_berichtsjahr));
  return h.length === 1 && h[0].modellansaetze && typeof h[0].modellansaetze === 'object' ? h[0].modellansaetze : null;
};
const mitSatz = (a) => { if (a[4] && a[4].lzs_modellansaetze === undefined) a[4].lzs_modellansaetze = satzFuer(a[4]); return a; };
/* v3660a · Ebene C am 17.11.2026 neu eingefroren (Marcel: Rueckfall der Modernisierungspunkte statt 0, Demo-MFH RND 18 -> 35,2 J.); der Uebergang altPunkte/C3 aus v3660 ist aufgeloest. */
const ccFall = (name, aendern, opt = {}) => {
  const fall = C.faelle[name];
  if (!fall) return null;
  const a = klon(fall.argumente);
  if (!opt.ohneSatz) mitSatz(a);
  if (aendern) aendern(a);
  return compute(...a);
};
const einOk = () => ({ objektart: 'mfh', baujahr: 1990, baustatus: 'bestand', wohnflaeche_qm: 400, anzahl_we: 6,
  stichtag_jahr: 2026, miete_markt_jahr: 36000, lzs_pct: 3.0, lzs_stufe: 'A', rnd_jahre: 40 });
const bwOk = () => bwEinfach(200000);
function fallB(id, fn) { E.B.faelle++; try { fn(); } catch (err) { pruefe('B', id, 'Lauf', false, 'Ausnahme: ' + err.message); } }

/* B1-B3 · am ECHTEN Band des Falls Westerfeld. v2600 (E1, Marcel 21.10.2026): Anker = Ø Miete
   des verwendeten Satzes (Bielefeld MFH 2025: 7,70 €/m²), Band ± 20 %; ausserhalb gilt der
   ANKER (ImmoWertA zu § 31 c), nicht mehr die Kante. Vorher (v2595): Band 9,50 × 0,7 bis
   × 1,15 um die Angebotsmiete; B2/B3 standen als „Entscheidung offen". */
const W = ccFall('westerfeld_body');
const band = W && W.ertragswert && W.ertragswert.miete_band;
const markt = band ? band.anker_qm : null;
fallB('B1', () => {
  if (!band) return pruefe('B', 'B1', 'Band aus Ebene C', false, 'westerfeld_body fehlt');
  pruefe('B', 'B1', 'Anker = Ø Miete des Satzes (Stufe satz_mittel), Band ± 20 %', band.anker_stufe === 'satz_mittel' && band.anker_qm === 7.7
    && band.unten_qm === 6.16 && band.oben_qm === 9.24, band.anker_stufe + ' ' + band.anker_qm + ', ' + band.unten_qm + '–' + band.oben_qm);
  const r = mieteNachBand(markt, band, markt);
  pruefe('B', 'B1', 'Ist ≈ Markt wird angesetzt', r.fuehrt === true && r.qm === markt, 'Ist ' + markt + ' €/m², Band ' + band.unten_qm + '–' + band.oben_qm);
  pruefe('B', 'B1', 'Stufe der Miete im Ergebnis benannt', !!(W.ertragswert.miete_stufe && W.ertragswert.miete_stufe.code === 'satz_mittel' && /Ø Miete/.test(W.ertragswert.miete_stufe.etikett)));
});
fallB('B2', () => {
  if (!band) return;
  const ist = Math.round(markt * 0.8 * 100) / 100, r = mieteNachBand(ist, band, markt);
  pruefe('B', 'B2', 'Ist −20 % (Bandgrenze) im Band → Ist angesetzt (ImmoWertA zu § 31 a)', r.lage === 'im_band' && r.qm === ist, 'Ist ' + ist + ' €/m²');
  const ist2 = Math.round(markt * 0.75 * 100) / 100, r2 = mieteNachBand(ist2, band, markt);
  pruefe('B', 'B2', 'Ist −25 % unter dem Band → marktüblicher Ansatz = Anker, nicht die Kante', r2.lage === 'unter' && r2.qm === markt && r2.kante === band.unten_qm, 'Ist ' + ist2 + ' → ' + r2.qm);
});
fallB('B3', () => {
  if (!band) return;
  const ist = Math.round(markt * 1.2 * 100) / 100, r = mieteNachBand(ist, band, markt);
  pruefe('B', 'B3', 'Ist +20 % (Bandgrenze) im Band → Ist angesetzt', r.lage === 'im_band' && r.qm === ist, 'Ist ' + ist);
  const ist2 = Math.round(markt * 1.25 * 100) / 100, r2 = mieteNachBand(ist2, band, markt);
  pruefe('B', 'B3', 'Ist +25 % über dem Band → Anker, keine dauerhafte Kapitalisierung des Mehrertrags', r2.lage === 'ueber' && r2.qm === markt, 'Ist ' + ist2 + ' → ' + r2.qm);
});
/* B12 · v2595 · MODELLPRUEFUNG DES ZINSSATZES. Bis v2594 war miete_modellkonform = true,
   sobald die Ist-Miete im Band lag. Geprueft am Fall Westerfeld mit den Modellansaetzen des
   Satzes, den der Bericht dort verwendet (Bielefeld, MFH, Berichtsjahr 2025) - gelesen aus der
   ECHTEN Registerdatei, nicht abgeschrieben. Die eingefrorenen Argumente fuehren das Feld
   lzs_modellansaetze noch nicht (Erfassung vor v2595): ohne Satz muss das Ergebnis null sein. */
const satzBielefeld = (() => {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(SRC, 'lib/register/lzs-swf-2026-nachernte.json'), 'utf8'));
    const s = (Array.isArray(j) ? j : (j.saetze || [])).find((x) => x.kennzahl === 'liegenschaftszinssatz'
      && String(x.ags).startsWith('05711') && x.zweig === 'mfh' && Number(x.berichtsjahr) === 2025);
    return s ? s.modellansaetze : null;
  } catch (e) { return null; }
})();
/* v2993 · B60 Zensus-Bestandsmiete als dritter Anker (lib/zensus_miete.js), vor der Angebotsmiete.
   Fortschreibung mit dem Nettokaltmietenindex (Destatis 2020=100): Mai 2022 102,7 -> Sep. 2026 111,9. */
const ZM = await lade('lib/zensus_miete.js');
const await_kappung = await lade('lib/kappung.js');   /* v2993 */
fallB('B60', () => {
  const z = { available: true, gemeinde: { name: 'Prüfgemeinde', miete_baujahr: { klasse: '1949-1978', wert: 5.0 }, miete_flaeche: { klasse: '60-80', wert: 6.0 } }, kreis: null };
  const r = ZM.zensusMieteAmStichtag(z, new Date('2026-09-15'));
  wert('B', 'B60a', 'Zensus Mittel der Klassen 5,0/6,0, fortgeschrieben ×111,9/102,7', r ? r.qm : null, Math.round(5.5 * 111.9 / 102.7 * 100) / 100, 0.001);
  pruefe('B', 'B60b', 'Gemeinde vor Kreis, Herkunft im Text', !!r && r.ebene === 'gemeinde' && /Zensus 2022/.test(r.text) && /Index der Nettokaltmieten/.test(r.text));
  pruefe('B', 'B60c', 'ohne Zensuswert kein Ergebnis', ZM.zensusMieteAmStichtag({ available: true, gemeinde: null, kreis: { name: 'K' } }, new Date()) === null);
  const W0 = ccFall('westerfeld_body', (a) => { a[4].amtliche_miete = null; a[4].zensus_miete = r; }, { ohneSatz: true });
  const bd = W0 && W0.ertragswert && W0.ertragswert.miete_band;
  pruefe('B', 'B60d', 'ohne amtliche Miete und ohne Satz: Anker = Zensus (nicht Angebot)', !!bd && bd.anker_stufe === 'zensus' && bd.anker_qm === r.qm,
    bd ? bd.anker_stufe + ' ' + bd.anker_qm : 'kein Band');
});
fallB('B12', () => {
  if (!satzBielefeld) return pruefe('B', 'B12', 'Registersatz Bielefeld MFH 2025', false, 'nicht gefunden');
  const W0 = ccFall('westerfeld_body', null, { ohneSatz: true });
  const ohne = W0 && W0.ertragswert;
  pruefe('B', 'B12a', 'ohne Satz: miete_modellkonform null, Modellpruefung nicht geprüft, kein Abzug',
    !!ohne && ohne.miete_modellkonform === null && ohne.modellpruefung && ohne.modellpruefung.geprueft === false
    && !(ohne.belastbarkeit.abzuege || []).some((a) => /Modell des Liegenschaftszinses/.test(a)));
  const mit = ccFall('westerfeld_body', (a) => { a[4].lzs_modellansaetze = satzBielefeld; });
  const e = mit && mit.ertragswert, mp = e && e.modellpruefung;
  if (!mp || !mp.geprueft) return pruefe('B', 'B12b', 'Modellpruefung mit Satz', false, 'nicht geprüft');
  wert('B', 'B12b', 'Ø Miete des Satzes (marktmiete_eur_qm)', mp.merkmale.miete.satz, 7.7, 0);
  pruefe('B', 'B12c', 'Westerfeld im Modell (Miete, RND, Fläche) → modellkonform true',
    e.miete_modellkonform === true && mp.abweichend.length === 0,
    'Miete ' + mp.merkmale.miete.ansatz + ' (' + mp.merkmale.miete.abweichung_pct + ' %), RND ' + mp.merkmale.rnd.ansatz + ' gegen ' + mp.merkmale.rnd.satz + ', Fläche ' + mp.merkmale.flaeche.ansatz + ' gegen ' + mp.merkmale.flaeche.satz);
  wert('B', 'B12d', 'Ertragswert gleich mit und ohne Satz (Ist im Band beider Anker)', e.value_eur, W0.ertragswert.value_eur, 0);
  /* v2600 · Satz-Miete 44 % unter der Ist-Miete. Seit E1 ist der Satz der Anker: die Wohnungen
     liegen ausserhalb seines Bandes, angesetzt wird seine Ø Miete - die Abweichung ist damit
     AUSGERAEUMT, und der Belastbarkeitsabzug der Modellpruefung greift nicht zusaetzlich (kein
     Doppelansatz). Vorher (v2595): Miete abweichend, −8, Ertragswert unveraendert 785.000. */
  const mq = mp.merkmale.miete.ansatz;
  const ma44 = Object.assign({}, satzBielefeld, { marktmiete_eur_qm: Math.round(mq / 1.44 * 100) / 100 });
  const ab = ccFall('westerfeld_body', (a) => { a[4].lzs_modellansaetze = ma44; });
  const e2 = ab && ab.ertragswert, mp2 = e2 && e2.modellpruefung;
  pruefe('B', 'B12e', 'Satz-Miete −44 %: angesetzt die Ø Miete des Satzes, Modellprüfung „im Modell", kein −8',
    !!mp2 && mp2.merkmale.miete.status === 'im_modell' && e2.miete_modellkonform === true
    && !(e2.belastbarkeit.abzuege || []).some((a) => /Miete außerhalb des Modells/.test(a))
    && e2.miete_stufe.code === 'satz_mittel' && Math.abs(e2.miete_herkunft.angesetzt_qm - ma44.marktmiete_eur_qm) < 0.011,
    mp2 ? mp2.merkmale.miete.abweichung_pct + ' %, angesetzt ' + e2.miete_herkunft.angesetzt_qm : '–');
  pruefe('B', 'B12f', 'Mehrertrag ohne Laufzeit: nur Szenarien, Ertragswert ohne boG, „vorläufig" benannt',
    !!e2 && e2.miete_bog && e2.miete_bog.n_offen === 4 && e2.miete_bog.n_angesetzt === 0 && e2.vorlaeufig_vor_bog === true
    && ab.ertragswert_kern.wert_ungerundet === e2.vorlaeufiger_ertragswert_eur + ((ab.ertragswert_kern.staffel.find((x) => x.pos === 'besondere objektspezifische Merkmale') || {}).wert || 0)
    && /Szenarien, keine gesetzliche Annahme/.test((ab.notes || []).join(' ')), e2 ? 'EW ' + e2.value_eur + ' (vorher 785.000)' : '–');
  /* die Modellpruefung meldet weiter, wo der Anker NICHT der Satz ist: amtliche Miete fuehrt
     (AGVGA-Modell), der Satz fuehrt eine 44 % niedrigere Ø Miete -> abweichend, −8 */
  const amt = ccFall('westerfeld_body', (a) => { a[4].lzs_modellansaetze = ma44; a[4].modellversion = 'agvga_nrw_2016';
    a[4].amtliche_miete = { verfuegbar: true, fuehrend: true, miete_qm: mq, quelle: 'Prüfer' }; });
  const e3 = amt && amt.ertragswert, mp3 = e3 && e3.modellpruefung;
  pruefe('B', 'B12g', 'Anker amtlich, Satz −44 %: Modellprüfung abweichend, Kundentext nennt beide Mieten',
    !!mp3 && e3.miete_stufe.code === 'amtlich' && mp3.merkmale.miete.status === 'abweichend' && e3.miete_modellkonform === false
    && /liegt 44 % über der Durchschnittsmiete, aus der der Gutachterausschuss den Liegenschaftszins abgeleitet hat/.test(mp3.text), mp3 ? mp3.text.slice(0, 80) : '');
  wert('B', 'B12h', 'dort −8 Belastbarkeit (Miete außerhalb des Modells)', e3 ? (e3.belastbarkeit.vor_modellpruefung || e3.belastbarkeit.pct) - e3.belastbarkeit.pct - (mp3.merkmale.rnd.status === 'abweichend' ? 8 : 0) - (mp3.merkmale.flaeche.status === 'abweichend' ? 8 : 0) : null, 8, 0);
  const ohneMiete = ccFall('westerfeld_body', (a) => { const m = Object.assign({}, satzBielefeld); delete m.marktmiete_eur_qm; a[4].lzs_modellansaetze = m; });
  pruefe('B', 'B12i', 'Satz ohne Ø Miete → modellkonform null („nicht prüfbar"), −3, Anker fällt auf die Angebotsmiete', !!ohneMiete && ohneMiete.ertragswert.miete_modellkonform === null
    && /nicht prüfbar/.test(ohneMiete.ertragswert.miete_modellkonform_grund || '') && e.belastbarkeit.pct - ohneMiete.ertragswert.belastbarkeit.pct === 3
    && ohneMiete.ertragswert.miete_stufe.code === 'angebot');
});
fallB('B4', () => {
  const L = ccFall('demo2leer');
  if (!L) return pruefe('B', 'B4', 'Fall demo2leer', false, 'fehlt in Ebene C');
  const k = L.ertragswert_kern || {};
  const roh = (k.staffel || []).find((z) => /^Rohertrag Wohnen/.test(z.pos));
  const ok = roh && /leere Fläche .* marktüblicher Miete/.test(roh.detail || '')
    && !(k.staffel || []).some((z) => /Leerstand|Herrichtung|Vermarktung|Mietausfall.*Leer/i.test(z.pos));
  /* v2600 · E3: Standard bleibt „voll vermietet" (Marcel 21.10.2026), benannt als vorlaeufiger
     Ertragswert vor boG; der Abzug ist je leerer Wohnung waehlbar (B16). Vorher: Entscheidung offen. */
  pruefe('B', 'B4', 'Leerstand mit Marktmiete, kein Abzug voreingestellt, „vorläufig vor boG" benannt', !!ok
    && L.ertragswert.vorlaeufig_vor_bog === true && /vor besonderen objektspezifischen/.test(L.ertragswert.bezeichnung || ''),
    roh ? String(roh.detail).slice(0, 60) : 'keine Rohertragszeile');
});
/* B4b · Leerstand OHNE jede Vergleichsmiete (kein Angebot, keine amtliche Miete):
   gemessen 21.10.2026 - die Ist-Miete der vermieteten Wohnungen wird auf die GANZE
   Wohnflaeche verteilt, die leere Wohnung traegt nichts, und der Ertragswert erscheint
   als "Ist-Miete (marktueblich)". Gemeldet, nicht geaendert (Entscheidung: Wert
   unterdruecken oder anderer Mietansatz). */
fallB('B4b', () => {
  const ohneMarkt = (a) => { a[2] = { listing_type: 'miete', source: 'keine_daten', sample_size: 0, median_per_sqm: null, comparables: [] }; };
  const L = ccFall('demo2leer', ohneMarkt, { ohneSatz: true }), V = ccFall('demo', ohneMarkt, { ohneSatz: true });   /* v2600: der Satz waere sonst der Anker */
  if (!L || !V) return pruefe('B', 'B4b', 'Faelle demo/demo2leer', false, 'fehlen');
  const eL = L.ertragswert || {}, eV = V.ertragswert || {};
  const roh = ((L.ertragswert_kern || {}).staffel || []).find((z) => /^Rohertrag Wohnen/.test(z.pos)) || {};
  /* v2595 · vorher (v2580) BEFUND: leere Flaeche 0 €, 4,72 statt 5,99 €/m², Ertragswert ausgewiesen */
  pruefe('B', 'B4b', 'Leerstand ohne Vergleichsmiete → kein Ertragswert, Grund genannt', !eL.available && eL.grund_code === 'leerstand_ohne_vergleichsmiete'
    && (L.notes || []).some((n) => /^Ertragswert entfällt: .*leer/.test(n)), eL.available ? 'ausgewiesen ' + eur(eL.value_eur) : 'kein Ertragswert');
  void eV; void roh;
});
fallB('B5', () => {
  const kN = ertragswert(Object.assign(einOk(), { bwk_modus: 'normiert', modellversion: 'agvga_nrw_2016' }), bwOk());
  const kA = ertragswert(Object.assign(einOk(), { bwk_modus: 'normiert' }), bwOk());
  pruefe('B', 'B5', 'Zins mit AGVGA-Modell → BWK nach diesem Modell (§ 10)', !!(kN.bwk_modell && kN.bwk_modell.modell === 'agvga_nrw') && !kA.bwk_modell,
    'BWK NRW ' + eur(Math.abs(zeile(kN, /^− Bewirtschaftungskosten/))) + ' gegen Anlage 3 ' + eur(Math.abs(zeile(kA, /^− Bewirtschaftungskosten/))));
});
/* B6/B7/B9 · Gegenueberstellung am Fall Westerfeld, Marktpreisindikation gesetzt */
const mitMpi = (faktor) => ccFall('westerfeld_body', (a) => { const ew = C.faelle.westerfeld_body.soll.ertragswert; a[3].market_value.estimated = Math.round(ew * faktor); });
/* v2595 · B6/B7 auf die Differenz mit Vorzeichen bezogen auf den Ertragswert. Soll und der
   Wert davor (spread_pct) stehen in der Falldatei (ebene_b.B6/B7). Die Gegenueberstellung
   rechnet mit dem ECHTEN Ertragswert des Falls; die Marktpreisindikation steht im Verhaeltnis
   910/800 bzw. 750/800 dazu - das Soll wird deshalb auf diesen Ertragswert skaliert. */
for (const [id, faktor] of [['B6', 910 / 800], ['B7', 750 / 800]]) {
  fallB(id, () => {
    const fb = F.ebene_b[id] || {}, soll = fb.soll || {};
    const r = mitMpi(faktor);
    const d = r && r.comparison ? r.comparison.differenz_zum_ertragswert : null;
    if (!d) return pruefe('B', id, 'comparison.differenz_zum_ertragswert', false, 'fehlt');
    const ew = d.ertragswert_eur, skal = ew / 800000;
    wert('B', id, 'Differenz € (MPI − Ertragswert)', d.absolut_eur, Math.round(soll.absolut_eur * skal), 1);
    wert('B', id, 'Differenz % vom Ertragswert', d.relativ_pct, soll.relativ_pct, 0.01);
    const sp = r.comparison.spread_pct;
    pruefe('B', id, 'spread_pct bleibt (rückwärtskompatibel)', sp != null && Math.abs(sp - fb.vorher.wert) < 0.051, 'spread ' + sp + ' %');
  });
}
fallB('B6b', () => {
  wert('B', 'B6b', 'Differenz ohne Ertragswert = null', CCS.differenzZumErtragswert(910000, null), null);
  wert('B', 'B6b', 'Differenz bei Ertragswert 0 = null', CCS.differenzZumErtragswert(910000, 0), null);
  const d = CCS.differenzZumErtragswert(910000, 800000), d2 = CCS.differenzZumErtragswert(750000, 800000);
  wert('B', 'B6b', 'Prompt-Beispiel +110.000', d.absolut_eur, 110000, 0);
  wert('B', 'B6b', 'Prompt-Beispiel +13,75 %', d.relativ_pct, 13.75, 0);
  wert('B', 'B6b', 'Prompt-Beispiel −50.000', d2.absolut_eur, -50000, 0);
  wert('B', 'B6b', 'Prompt-Beispiel −6,25 %', d2.relativ_pct, -6.25, 0);
});
fallB('B8', () => {
  const k = ertragswert(Object.assign(einOk(), { miete_ist_jahr: 28800, bwk_modus: 'normiert' }), bwOk());
  pruefe('B', 'B8', 'Ist −20 %: Rohertrag bleibt Marktmiete, kein boG-Automatismus',
    zeile(k, /^= Rohertrag/) === 36000 && !(k.staffel || []).some((z) => /objektspezifisch/.test(z.pos))
    && k.hinweise.some((h) => /besonderes objektspezifisches Merkmal/.test(h)));
});
fallB('B9', () => {
  const r = mitMpi(1);
  pruefe('B', 'B9', 'Angebotswert heißt Marktpreisindikation, nicht Vergleichswert', !!r && r.comparison.basis === 'angebote'
    && /Marktpreisindikation/.test(r.comparison.bezeichnung) && /keine Kaufpreise/.test(r.comparison.basis_hinweis));
});
fallB('B10', () => {
  const ohneRoh = ertragswert(Object.assign(einOk(), { miete_markt_jahr: 0 }), bwOk());
  wert('B', 'B10a', 'ohne Rohertrag kein Ertragswert', ohneRoh.wert, null);
  const ohneRnd = ertragswert(Object.assign(einOk(), { baujahr: null, rnd_jahre: null }), bwOk());
  wert('B', 'B10b', 'ohne Baujahr/RND kein Ertragswert', ohneRnd.wert, null);
  const ohneBw = ertragswert(einOk(), null);
  wert('B', 'B10c', 'ohne Bodenwert kein Ertragswert (§§ 28, 29 brauchen ihn)', ohneBw.wert, null);
  pruefe('B', 'B10c', 'Grund wird genannt', (ohneBw.warnungen || []).some((w) => /Bodenwert/.test(w) && /nicht ausgewiesen/.test(w)), (ohneBw.warnungen || [])[0] ? String(ohneBw.warnungen[0]).slice(0, 70) : 'keine Warnung');
  const bwEtw = bodenwert({ flaeche_qm: 800, brw_sqm: 200, ist_wohnung: true });
  wert('B', 'B10d', 'ETW ohne MEA: kein Bodenwert und kein Ertragswert', ertragswert(Object.assign(einOk(), { objektart: 'etw', anzahl_we: 1, wohnflaeche_qm: 70, miete_markt_jahr: 6000 }), bwEtw).wert, null);
  const swBasis = { nhk_typ: '1.01', bgf_direkt: 200, baupreisindex: 1.91, gnd_jahre: 80, rnd_jahre: 40 };
  pruefe('B', 'B10e', 'Sachwert ohne Standardstufe entfällt', sachwert(swBasis, { vollstaendig: true, wert: 100000 }, null).anwendbar === false);
  pruefe('B', 'B10f', 'Sachwert ohne Baupreisindex entfällt', sachwert(Object.assign({}, swBasis, { standardstufe: 3, baupreisindex: null }), { vollstaendig: true, wert: 100000 }, null).anwendbar === false);
  pruefe('B', 'B10g', 'MFH-Sachwert ohne BGF/Typ entfällt', sachwert({ nhk_typ: null, objektart: 'mfh', wohnflaeche_qm: 400, standardstufe: 3, baupreisindex: 1.91, gnd_jahre: 80, rnd_jahre: 40 }, { vollstaendig: true, wert: 100000 }, null).anwendbar === false);
  /* B10i · dieselbe Frage beim Sachwert (§ 35 Abs. 2: vorlaeufiger Sachwert = bauliche Anlagen + Aussenanlagen
     + BODENWERT). Gemessen: nhk2010.sachwert gibt ohne Bodenwert den Gebaeudewert als Sachwert aus (mit Warnung).
     Gemeldet, nicht geaendert - nicht Teil des Auftrags v2580. */
  /* v2595 · vorher (v2580) BEFUND: 159.485 € = nur Gebaeude als Sachwert ausgewiesen */
  const swOhneBw = sachwert(Object.assign({}, swBasis, { standardstufe: 3 }), null, { wert: 1.0 });
  pruefe('B', 'B10i', 'Sachwert ohne Bodenwert entfällt (§ 35 Abs. 2), Grund genannt', swOhneBw.wert == null && swOhneBw.anwendbar === false
    && swOhneBw.grund_code === 'bodenwert_fehlt' && /§ 35 Abs. 2/.test(swOhneBw.grund || ''), swOhneBw.wert != null ? eur(swOhneBw.wert) : 'kein Wert');
  /* pp6 · B10k EFH mit drei Vollgeschossen: NHK 2010 kennt für Ein- und Zweifamilienhäuser keinen Typ (x.01 bis x.33 enden bei
     Erd- und Obergeschoss). Die Landing schickt dann keinen Gebäudetyp, der Mapper bildet keinen nhk_typ, der Sachwert rechnet nicht halb. */
  const sw3 = sachwert({ nhk_typ: null, objektart: 'efh', wohnflaeche_qm: 180, standardstufe: 3, baupreisindex: 1.91, gnd_jahre: 80, rnd_jahre: 40 }, { vollstaendig: true, wert: 100000 }, { wert: 1.0 });
  pruefe('B', 'B10k', 'EFH mit 3 Vollgeschossen (kein NHK-Typ): kein Sachwert, Grund genannt', sw3.anwendbar === false && sw3.wert == null && !!sw3.grund, sw3.wert != null ? eur(sw3.wert) : String(sw3.grund || '').slice(0, 60));
  const swEtw = sachwert(Object.assign({}, swBasis, { standardstufe: 3 }), bwEtw, null);
  pruefe('B', 'B10j', 'ETW ohne MEA: kein Sachwert, Grund nennt den Miteigentumsanteil', swEtw.wert == null && /Miteigentumsanteil/.test(swEtw.grund || ''));
  /* Pauschalweg im CrossCheck: Haus ohne Typ/Stufe und OHNE Grundstuecksflaeche */
  const pausch = CCS.CrossCheckService.compute({ property_type: 'efh', living_area: 140, build_year: 1990, plot_area: null },
    { available: true, value_sqm: 200 }, null, { market_value: { estimated: null } }, {});
  /* v6110 · Marcel 04.12.2026: ohne NHK-Gebaeudeart kein Sachwert, auch kein Pauschalweg (Wohnflaeche × 1,35).
     Bis v6100 hiessen die beiden Punkte „Pauschalweg ohne Bodenwert: kein Sachwert“ (grund_code bodenwert_fehlt)
     und „Pauschalweg mit Bodenwert rechnet weiter (vorläufig)“. */
  pruefe('B', 'B10k', 'Haus ohne Gebäudeart, ohne Bodenwert: kein Sachwert, Hinweis nennt die Gebäudeart', !!pausch && pausch.sachwert && pausch.sachwert.available === false
    && pausch.sachwert.grund_code === 'nhk_angaben_fehlen' && /Gebäudeart/.test(pausch.sachwert.grund || ''),
    pausch && pausch.sachwert && pausch.sachwert.available ? 'ausgewiesen ' + eur(pausch.sachwert.value_eur) : String((pausch && pausch.sachwert && pausch.sachwert.grund) || '').slice(0, 80));
  const pauschMit = CCS.CrossCheckService.compute({ property_type: 'efh', living_area: 140, build_year: 1990, plot_area: 500 },
    { available: true, value_sqm: 200 }, null, { market_value: { estimated: null } }, {});
  const _sw6110 = (pauschMit && pauschMit.sachwert) || {};
  pruefe('B', 'B10k', 'Haus ohne Gebäudeart, mit Bodenwert: kein Sachwert (kein Pauschalweg 1,35), Hinweis nennt Gebäudeart und Standardstufe',
    _sw6110.available === false && _sw6110.value_eur == null
    && _sw6110.grund.includes('Gebäudeart nach NHK 2010 (Hausform, Geschosse und Unterkellerung, Dachausbildung)')
    && _sw6110.grund.includes('Standardstufe') && !/1,35|–|;/.test(_sw6110.grund),
    _sw6110.available ? 'ausgewiesen ' + eur(_sw6110.value_eur) : String(_sw6110.grund || '').slice(0, 160));
  const _ohneStufe = CCS.CrossCheckService.compute({ property_type: 'efh', living_area: 140, build_year: 1990, plot_area: 500, nhk_typ: '1.01' },
    { available: true, value_sqm: 200 }, null, { market_value: { estimated: null } }, {});
  pruefe('B', 'B10k', 'Haus mit Gebäudeart ohne Standardstufe: kein Sachwert, Hinweis nennt nur die Standardstufe', !!_ohneStufe && _ohneStufe.sachwert.available === false
    && JSON.stringify(_ohneStufe.sachwert.fehlt) === JSON.stringify(['die Standardstufe']), JSON.stringify(_ohneStufe && _ohneStufe.sachwert.fehlt));
  const _mitTyp = CCS.CrossCheckService.compute({ property_type: 'efh', living_area: 140, build_year: 1990, plot_area: 500, nhk_typ: '1.01', standardstufe: 3 },
    { available: true, value_sqm: 200 }, null, { market_value: { estimated: null } }, {});
  const _mtJ = JSON.stringify((_mitTyp && _mitTyp.sachwert) || {});
  pruefe('B', 'B10k', 'Haus mit Gebäudeart, ohne BGF: Sachwert nach NHK, BGF aus nhk2010.bgf() (140 × 2,3 = 322 m²), nicht × 1,35 (189 m²)',
    !!_mitTyp && _mitTyp.sachwert.available === true && !_mitTyp.sachwert.pauschal && _mtJ.includes('322') && _mtJ.includes('Faktor 2,3') && !/\b189\b/.test(_mtJ),
    _mtJ.slice(0, 200));
  const ohneZins = ertragswert(Object.assign(einOk(), { lzs_pct: null, lzs_stufe: null }), bwOk());
  pruefe('B', 'B10h', 'ohne Zins: § 256 BewG als Stufe D (Ausnahme LZS, Marcel 19.10.)', ohneZins.wert != null && ohneZins.lzs.stufe === 'D');
});
fallB('B11', () => {
  const k0 = ertragswert(Object.assign(einOk(), { bwk_modus: 'normiert', bwk_mietausfall_pct: null }), bwOk());
  wert('B', 'B11a', 'Number(null) ist kein 0 %: Mietausfall 2 % von 36.000', zeile(k0, /^Mietausfallwagnis/), 720, 0);
  const kNeg = ertragswert(Object.assign(einOk(), { bwk_modus: 'manuell', bwk_gesamt_jahr: 40000 }), bwOk());
  wert('B', 'B11b', 'negativer Reinertrag: kein Ertragswert', kNeg.wert, null);
  wert('B', 'B11c', 'Barwertfaktor bei 0 % = Jahre', barwertfaktor(0, 30), 30, 0);
  wert('B', 'B11d', 'Stichtag 2026: Verwaltung je WE', bwkAnsaetze(2026).werte.verw_we, 367, 0);
  const b30 = bwkAnsaetze(2030);
  pruefe('B', 'B11e', 'Stichtag 2030: Werte 2026, als abweichend benannt', b30.jahr_je_feld.verw_we === 2026 && b30.abweichend.length === 5);
  const k20 = ertragswert(Object.assign(einOk(), { bwk_modus: 'normiert', stichtag_jahr: 2020 }), bwOk());
  pruefe('B', 'B11f', 'Stichtag 2020 (vor Anlage 3 2021): Warnung „vorläufig"', k20.warnungen.some((w) => /Stichtagsjahr 2020/.test(w)));
  /* Sensitivitaet ist dieselbe Rechnung mit Zins + 0,5 - auch mit nicht rentierlicher Teilflaeche */
  const ein = einManuell({ objektart: 'mfh', lzs_pct: 6.0, rnd_jahre: 50 }, { rohertrag: 20000, bwk: 5000 });
  const kS = ertragswert(ein, bwEinfach(100000, 40000));
  const kP = ertragswert(Object.assign({}, ein, { lzs_pct: 6.5 }), bwEinfach(100000, 40000));
  wert('B', 'B11g', 'Sensitivität +0,5 % = Kern mit 6,5 % (rentierlicher Bodenwert)', kS.sensitivitaet ? kS.sensitivitaet.lzs_plus_05.wert : null, kP.wert, 0);
});

/* B13 · v2611 · E6 · DAS DEALPILOT-LANDESMITTEL (nur Liegenschaftszins, Stufe N).
   Am echten Modul lib/lzs_naeherung.js und der echten lzs-naeherung.json; die
   Sollwerte kommen aus der JSON selbst (Zelle), geprueft wird, dass Kern und
   Tabelle zusammenpassen und die Regeln (>= 8 Ausschuesse, besser als § 256
   und Formel) in jeder verdrahteten Zelle gelten. */
let LZN = null, WPS = null;
try { LZN = await lade('lib/lzs_naeherung.js'); } catch (e) { LZN = null; }
try { WPS = await lade('services/WertParameterService.js'); } catch (e) { WPS = null; }
fallB('B13', () => {
  if (!LZN || !LZN.lzsLandesmittel) return pruefe('B', 'B13', 'lzsLandesmittel geladen', false, 'fehlt');
  const d = LZN.lzsNaeherungsDaten(), Z = (d && d.landesmittel && d.landesmittel.zellen) || {};
  const an = Object.entries(Z).filter(([, z]) => z.verdrahtet);
  pruefe('B', 'B13a', 'jede verdrahtete Zelle: >= 8 Ausschüsse, genauer als § 256 und (wo die Formel rechnet) als die Formel',
    an.length > 0 && an.every(([, z]) => z.ausschuesse >= 8 && z.saetze >= 8 && z.fehler_loao.landesmittel_median_pp < z.fehler_loao.bewg256_median_pp
      && (!z.formel_rechnet_im_land || z.fehler_loao.landesmittel_median_pp < z.fehler_loao.formel_median_pp)),
    an.map(([k]) => k).join(' '));
  const zHe = Z['HE|MFH'];
  const lm = LZN.lzsLandesmittel({ ags: '06411000', objektart: 'mfh', rnd: 30 });
  if (!zHe || !zHe.verdrahtet) return pruefe('B', 'B13b', 'Zelle HE|MFH verdrahtet', false, zHe ? zHe.grund : 'fehlt');
  wert('B', 'B13b', 'Darmstadt MFH: Landesmittel = Median der Zelle HE|MFH', lm.verfuegbar ? lm.pct : null, zHe.median_pct, 0);
  pruefe('B', 'B13c', 'Spanne um den Wert (± P80 der Kreuzvalidierung), Deckung gemessen',
    lm.pct_von < lm.pct && lm.pct < lm.pct_bis && Math.abs((lm.pct_bis - lm.pct) - zHe.spanne_p80_pp) < 0.011 && lm.spanne_deckung === zHe.spanne_deckung_pct,
    lm.pct_von + '–' + lm.pct_bis + ' %, Deckung ' + lm.spanne_deckung + ' %');
  pruefe('B', 'B13d', 'Kennzeichnung „DealPilot-Landesmittel aus n amtlichen Zinssätzen" mit Land und Objektart',
    new RegExp('DealPilot-Landesmittel aus ' + zHe.saetze + ' amtlichen Zinssätzen').test(lm.hinweis) && /Hessen, Mehrfamilienhäuser/.test(lm.hinweis) && /nicht amtlich/.test(lm.hinweis),
    lm.hinweis.slice(0, 90));
  const efh = LZN.lzsLandesmittel({ ags: '06411000', objektart: 'efh', rnd: 40 });
  const efhF = LZN.lzsNaeherung({ ags: '06411000', objektart: 'efh', rnd: 40 });
  pruefe('B', 'B13e', 'HE EZFH: Formel genauer → kein Landesmittel, die Formel rechnet (mit Spanne)',
    !efh.verfuegbar && efh.grund === 'formel_besser' && efhF.verfuegbar && efhF.pct_von < efhF.pct && efhF.spanne_deckung > 0, efh.grund);
  const bw = LZN.lzsLandesmittel({ ags: '08115001', objektart: 'efh', rnd: 40 });
  pruefe('B', 'B13f', 'BW EZFH: unter 8 Ausschüssen → kein Landesmittel', !bw.verfuegbar && bw.grund === 'zu_wenig_saetze',
    Z['BW|EZFH'] ? Z['BW|EZFH'].saetze + ' Sätze / ' + Z['BW|EZFH'].ausschuesse + ' Ausschüsse' : '–');
  pruefe('B', 'B13g', 'Gewerbe und RND außerhalb 5–80: kein Landesmittel',
    !LZN.lzsLandesmittel({ ags: '06411000', objektart: 'buero' }).verfuegbar && !LZN.lzsLandesmittel({ ags: '06411000', objektart: 'mfh', rnd: 90 }).verfuegbar);
  if (WPS && WPS.zinsHerkunft) {
    const h = WPS.zinsHerkunft({ wert: lm.pct, stufe: 'N', dealpilot_landesmittel: true, pct_von: lm.pct_von, pct_bis: lm.pct_bis,
      spanne_deckung: lm.spanne_deckung, formel: { weg: 'landesmittel', ...lm.landesmittel } });
    pruefe('B', 'B13h', 'Herkunft: Ebene dealpilot_landesmittel, unter A, Etikett mit Land/Objektart/Jahrgang, Spanne',
      h.ebene === 'dealpilot_landesmittel' && h.unter_a === true && /^DealPilot-Landesmittel aus [0-9]+ amtlichen Zinssätzen [(]Hessen, Mehrfamilienhäuser, Jahrgänge? [0-9]{4}/.test(h.etikett)
      && h.spanne && h.spanne.pct_von === lm.pct_von && !!h.weg, h.etikett);
    const hF = WPS.zinsHerkunft({ wert: efhF.pct, stufe: 'N', dealpilot_formel: true, pct_von: efhF.pct_von, pct_bis: efhF.pct_bis, spanne_deckung: efhF.spanne_deckung, formel: efhF.formel });
    pruefe('B', 'B13i', 'E4: Formel-Herkunft trägt die Spanne', hF.ebene === 'dealpilot_formel' && hF.spanne && hF.spanne.pct_bis === efhF.pct_bis);
  } else hinweise.push('B13h/i übersprungen: WertParameterService nicht geladen');
  /* Ertragswertwirkung (Kern): MFH 6 WE, Rohertrag 36.000, RND 30 - Formel gegen Landesmittel */
  const fMfh = LZN.lzsNaeherung({ ags: '06411000', objektart: 'mfh', rnd: 30 });
  const kF = ertragswert(Object.assign(einOk(), { lzs_pct: fMfh.pct, lzs_stufe: 'N', rnd_jahre: 30 }), bwOk());
  const kL = ertragswert(Object.assign(einOk(), { lzs_pct: lm.pct, lzs_stufe: 'N', rnd_jahre: 30 }), bwOk());
  pruefe('B', 'B13j', 'Ertragswert rechnet mit dem Landesmittel (Stufe N)', kL.wert > 0 && kL.lzs.stufe === 'N' && kL.wert !== kF.wert,
    'Formel ' + fMfh.pct + ' % → ' + eur(kF.wert) + ' · Landesmittel ' + lm.pct + ' % → ' + eur(kL.wert));
});

/* B37 · v2730 · ZUGANGSSPERRE ODER FACHLICHE SPERRE (Marcel 22.10.2026).
   Ist der Registersatz NUR gesperrt, weil der Wert kostenpflichtig/genehmigungs-
   pflichtig/nichtkommerziell/auf Anfrage ist (Feld `zugang`), rechnet Stufe N mit
   dem Weg zum Bericht; fachliche Sperre und Rueckfrage bleiben § 256 mit Weg.
   Am ECHTEN WertParameterService, echten Register, ohne Datenbank (die Tabelle
   mb.wert_parameter fuehrt BW nicht). Orte aus nachernte-2026-10b-bw-wege.json
   und lzs-swf-bw-2026-wege.json. */
const _b37 = {};
if (WPS && WPS.WertParameterService) {
  const _efh = { objart: 'efh', haustyp: 'freistehend', nutzung: 'vermietet', baujahr: 1985, restnutzungsdauer: 40, einheiten: 1 };
  const _mfh = { objart: 'mfh', nutzung: 'vermietet', baujahr: 1970, restnutzungsdauer: 30, einheiten: 6 };
  const _lz = (ags, art, o) => WPS.WertParameterService.liegenschaftszins({ ags, objektart: art, anzahlWe: o.einheiten,
    brwSqm: 200, stichtag: '2026-10-01', objekt: o }).catch((e) => ({ fehler: e.message }));
  _b37.mannheim = await _lz('08222000', 'efh', _efh);      /* kostenpflichtig, 40 € */
  _b37.sindelfingen = await _lz('08115045', 'mfh', _mfh);  /* genehmigungspflichtig */
  _b37.altdorf = await _lz('08115002', 'efh', _efh);       /* fachlich: Widerspruch im Dokument */
  _b37.boeblingen = await _lz('08115003', 'efh', _efh);    /* Rueckfrage: Achse fehlt */
}
fallB('B37', () => {
  if (!WPS || !WPS.WertParameterService || !LZN || !LZN.registerSperreKlasse) return pruefe('B', 'B37', 'WertParameterService/registerSperreKlasse geladen', false, 'fehlt');
  const m = _b37.mannheim || {}, s = _b37.sindelfingen || {}, a = _b37.altdorf || {}, b = _b37.boeblingen || {};
  const wm = (m.zins_herkunft && m.zins_herkunft.weg) || {};
  pruefe('B', 'B37a', 'Mannheim EFH (kostenpflichtige Sperre) → Stufe N, gekennzeichnet, Weg mit Preis und Bestell-Link',
    m.stufe === 'N' && m.zugang_sperre && m.zugang_sperre.zugang === 'kostenpflichtig'
    && /^abgeleitet aus der DealPilot-Formel|^DealPilot-Landesmittel/.test(m.zins_herkunft.etikett)
    && /gegen Gebühr — genauer geht es mit seinem Wert/.test(wm.text || '') && /40 Euro/.test(wm.text || '')
    && wm.bestell_url === 'https://www.service-bw.de/zufi/leistungen/6015515' && !wm.url
    && /Bestellweg: https:\/\/www\.service-bw\.de/.test(wm.text || ''),
    m.stufe + ' ' + m.wert + ' % · ' + String(wm.text || m.fehler || '').slice(0, 70));
  const ws = (s.zins_herkunft && s.zins_herkunft.weg) || {};
  pruefe('B', 'B37b', 'Sindelfingen MFH (genehmigungspflichtig) → Stufe N, Weg nennt die Genehmigung',
    s.stufe === 'N' && s.zugang_sperre && s.zugang_sperre.zugang === 'genehmigungspflichtig' && /Genehmigung/.test(ws.text || ''),
    s.stufe + ' ' + s.wert + ' %');
  pruefe('B', 'B37c', 'Altdorf EFH (fachliche Sperre) → § 256 mit Weg, Grund fachliche_sperre',
    a.stufe === 'D' && !a.zugang_sperre && a.dealpilot_formel_nicht && a.dealpilot_formel_nicht.sperre === 'fachliche_sperre'
    && a.zins_herkunft && a.zins_herkunft.weg && /örtlichen Liegenschaftszinssatz/.test(a.zins_herkunft.weg.text),
    a.stufe + ' ' + (a.dealpilot_formel_nicht && a.dealpilot_formel_nicht.sperre));
  pruefe('B', 'B37d', 'Böblingen EFH (Rückfrage) → § 256, keine Formel',
    b.stufe === 'D' && !b.zugang_sperre && b.dealpilot_formel_nicht && b.dealpilot_formel_nicht.sperre === 'rueckfrage',
    b.stufe + ' ' + (b.rueckfrage && b.rueckfrage.grund));
  /* reine Klassierung: Feld statt Freitext; aelterer Jahrgang entscheidet nicht */
  const K = LZN.registerSperreKlasse;
  const sp = (zugang, zweig = 'ezfh', j = 2025) => ({ vollstaendig: false, warum_kein_wert: 'x', zugang, zweig, berichtsjahr: j, gaa_name: 'GAA X', bestell_url: 'https://x' });
  const wert = { zweig: 'etw', berichtsjahr: 2025, formel: { wert: 2.1 } };
  const rfZ = { grund: 'datensatz_unvollstaendig', zweig: 'ezfh' };
  const k1 = K([sp('kostenpflichtig'), sp('nichtkommerziell', 'mfh')], null);
  const k2 = K([sp('auf_anfrage_kostenfrei')], rfZ);
  const k3 = K([sp('kostenfrei')], rfZ);
  const k4 = K([sp('kostenpflichtig'), wert], { grund: 'lage', zweig: 'ezfh' });
  const k5 = K([sp('kostenpflichtig'), wert], rfZ);
  const alt = sp(undefined, 'ezfh', 2024), neu = sp('kostenpflichtig', 'ezfh', 2025);
  const k6 = K([alt, neu], rfZ, (z) => (z === 'ezfh' ? neu : null));
  const k7 = K([alt, neu], rfZ);
  const k8 = K([sp('kostenpflichtig')], { grund: 'register_fehler' });
  pruefe('B', 'B37e', 'Klassierung: nur Zugangssperren → zugang; auf_anfrage_kostenfrei/kostenfrei → fachlich; Rückfrage bei Wertsatz → fachlich; Objektzweig gesperrt neben Wertsatz → zugang; jüngster Jahrgang entscheidet; Registerfehler → fachlich',
    k1.klasse === 'zugang' && k2.klasse === 'fachlich' && k3.klasse === 'fachlich' && k4.klasse === 'fachlich'
    && k5.klasse === 'zugang' && k6.klasse === 'zugang' && k7.klasse === 'fachlich' && k8.klasse === 'fachlich',
    [k1, k2, k3, k4, k5, k6, k7, k8].map((k) => k.klasse[0]).join(''));
  /* Ertragswert vorher (§ 256) / nachher (N) an zwei BW-Objekten, echter Kern */
  const n256 = (art, we) => IW.lzsNach256(art, 200, we).pct;
  const efhEin = () => ({ objektart: 'efh', baujahr: 1985, baustatus: 'bestand', wohnflaeche_qm: 150, anzahl_we: 1,
    stichtag_jahr: 2026, miete_markt_jahr: 15000, rnd_jahre: 40 });
  const eV = ertragswert(Object.assign(efhEin(), { lzs_pct: n256('efh', 1), lzs_stufe: 'D' }), bwEinfach(150000));
  const eN = ertragswert(Object.assign(efhEin(), { lzs_pct: m.wert, lzs_stufe: 'N' }), bwEinfach(150000));
  const mV = ertragswert(Object.assign(einOk(), { lzs_pct: n256('mfh', 6), lzs_stufe: 'D', rnd_jahre: 30 }), bwOk());
  const mN = ertragswert(Object.assign(einOk(), { lzs_pct: s.wert, lzs_stufe: 'N', rnd_jahre: 30 }), bwOk());
  _b37.ew = { efh: [n256('efh', 1), eV.wert, m.wert, eN.wert], mfh: [n256('mfh', 6), mV.wert, s.wert, mN.wert] };
  pruefe('B', 'B37f', 'Ertragswert rechnet nachher mit Stufe N (EFH Mannheim, MFH Sindelfingen), vorher mit § 256',
    eV.wert > 0 && eN.wert > 0 && mV.wert > 0 && mN.wert > 0 && eN.lzs.stufe === 'N' && mN.lzs.stufe === 'N' && eN.wert !== eV.wert && mN.wert !== mV.wert,
    'EFH ' + n256('efh', 1) + ' % → ' + eur(eV.wert) + ' / ' + m.wert + ' % → ' + eur(eN.wert)
    + ' · MFH ' + n256('mfh', 6) + ' % → ' + eur(mV.wert) + ' / ' + s.wert + ' % → ' + eur(mN.wert));
});

/* B14 · v2612 · UK-FORMEL 0,5- BIS 3,0-FACH, ZWEITER AST OBERHALB 2,5.
   E5 (v2610: Kappung bei 2,0) zurueckgenommen - die Begruendung kam aus einer
   Teilmenge. Geprueft wird die Geltung, beide Aeste und die Messung an der
   GENAUEN Stuetzstelle (uk-naeherung.json pruefung_genau): die Naeherung muss
   dort im Median besser sein als ohne Anpassung, sonst gehoert der Ast gekappt. */
let UKF = null;
try { UKF = await lade('lib/umrechnung_flaeche.js'); } catch (e) { UKF = null; }
fallB('B14', () => {
  if (!UKF || !UKF.naeherung) return pruefe('B', 'B14', 'umrechnung_flaeche geladen', false, 'fehlt');
  const j = JSON.parse(fs.readFileSync(path.join(SRC, 'lib/uk-naeherung.json'), 'utf8'));
  const o = j.oberhalb || {};
  pruefe('B', 'B14a', 'uk-naeherung.json: Geltung bis 3,0, zweiter Ast ab 2,5', j.gilt_fuer.verhaeltnis_bis === 3 && o.ab === 2.5 && o.rest_faktor > 0,
    'bis ' + j.gilt_fuer.verhaeltnis_bis + ', Restfaktor ' + o.rest_faktor);
  const n = (fl) => UKF.naeherung({ objektart: 'efh', flaeche_qm: fl, bezugsgroesse_qm: 600, brw_eur_qm: 200, geschosszahl: 'II' });
  const b = j.alle.b, r4 = (x) => Math.round(x * 10000) / 10000;
  const k25 = n(1500), k30 = n(1800);
  wert('B', 'B14b', '2,5-fach: Potenz (2,5)^b', k25.verfuegbar ? k25.koeffizient_bauland : null, r4(Math.pow(2.5, b)), 0.0001);
  wert('B', 'B14c', '3,0-fach: zweiter Ast (2,5^b·2,5 + 0,5·c)/3', k30.verfuegbar ? k30.koeffizient_bauland : null, r4((Math.pow(2.5, b) * 2.5 + 0.5 * o.rest_faktor) / 3), 0.0001);
  const ueber = n(1806);
  pruefe('B', 'B14d', '3,01-fach: keine Näherung (ausserhalb_bereich)', !ueber.verfuegbar && ueber.grund === 'ausserhalb_bereich', ueber.grund);
  const g = j.pruefung_genau || {}, g25 = g.bei_2_5 || {}, g30 = g.bei_3_0_zweiter_ast || {};
  pruefe('B', 'B14e', 'genaue Stützstelle, alle Tabellen: Näherung bei 2,5 und 3,0 besser als ohne Anpassung (Median)',
    g25.naeherung_median_pct < g25.ohne_anpassung_median_pct && g30.naeherung_median_pct < g30.ohne_anpassung_median_pct,
    '2,5: ' + g25.naeherung_median_pct + ' gegen ' + g25.ohne_anpassung_median_pct + ' % · 3,0: ' + g30.naeherung_median_pct + ' gegen ' + g30.ohne_anpassung_median_pct + ' %');
});

/* ══ v2600 · E2 · MIETABWEICHUNG ALS boG (B20-B22), E3 (B23), E4 (B24), Prompt-Test 8 (B8b) ══ */
const westerfeldMit = (fn) => ccFall('westerfeld_body', (a) => { fn(a[0].einheiten_miete[0], a); });
const anteil = (e) => e && e.ertragswert;
/* der eigene boG des Objekts (Westerfeld: Sanierungskosten −26.000 €) steht unveraendert daneben */
const eigenerBog = (r) => { const z = ((r && r.ertragswert_kern && r.ertragswert_kern.staffel) || []).find((s) => s.pos === 'besondere objektspezifische Merkmale'); return z ? z.wert : 0; };
fallB('B20', () => {
  /* WE 1 mit 500 €/Monat (5,13 €/m²) unter dem Band 6,16-9,24; Restlaufzeit 5 Jahre (Eingabe) */
  const r = westerfeldMit((w) => { w.ist_monat = 500; w.mv_abw_jahre = 5; }), e = anteil(r);
  const z = e && e.miete_bog && e.miete_bog.zeilen[0];
  const f = 390 / 390, diff = Math.round(500 * 12 * f) - Math.round(7.7 * 97.5 * 12);
  pruefe('B', 'B20', 'Underrent mit Laufzeit → boG angesetzt', !!z && z.angesetzt && z.art === 'underrent' && z.jahre === 5 && z.jahre_quelle === 'eingabe', z ? JSON.stringify(z).slice(0, 90) : '–');
  wert('B', 'B20', 'boG = Differenz × Barwertfaktor (2,5 % / 5 J.)', z ? z.barwert_eur : null, barwertAbweichung(diff, e.liegenschaftszins_pct, 5), 0);
  const kz = (r.ertragswert_kern.staffel || []).find((s) => /Merkmal: Mietabweichung/.test(s.pos));
  pruefe('B', 'B20', 'eigene boG-Zeile nach dem vorläufigen Ertragswert, Ertragswert = vorläufig + boG', !!kz && kz.wert === z.barwert_eur
    && r.ertragswert_kern.wert_ungerundet === e.vorlaeufiger_ertragswert_eur + z.barwert_eur + eigenerBog(r) && e.vorlaeufig_vor_bog === false && e.bezeichnung === 'Ertragswert');
});
fallB('B21', () => {
  const r = westerfeldMit((w) => { w.ist_monat = 500; }), e = anteil(r);
  const b = e && e.miete_bog;
  /* v2993 · Wohnung unter dem Band ohne Vertragsdatum: Dauer aus dem Erhoehungspfad nach § 558 BGB
     (lib/kappung.js), nicht mehr die Szenarien 3/5/10 (ImmoWertA zu § 31 c). Bis v2992 stand hier
     „ohne Laufzeit: Szenarien 3/5/10 Jahre, nichts angesetzt". */
  const z = b && b.zeilen && b.zeilen[0];
  pruefe('B', 'B21', 'ohne Laufzeit (Wohnung, unter dem Band): § 558-Pfad angesetzt, keine Szenarien', !!z && b.n_angesetzt === 1 && b.n_offen === 0
    && !b.szenarien && z.jahre_quelle === 'bgb558' && z.barwert_eur < 0 && z.pfad558 && z.pfad558.schritte[0].ab_monat === 36   /* v3150 · ohne Historie: vorsichtige Annahme 36 Monate */
    && z.pfad558.schritte[0].miete_monat === Math.round(Math.min(500 * (1 + z.pfad558.kappung_pct / 100), (z.differenz_jahr * -1 + 6000) / 12) * 100) / 100,
    z ? z.jahre + ' J., ' + z.barwert_eur + ' €, ' + JSON.stringify(z.pfad558 && z.pfad558.schritte.slice(0, 2)) : 'keine Zeile');
  pruefe('B', 'B21', 'Ertragswert = vorläufig + Barwert des Pfads (+ eigener boG)', !!e && !!z
    && r.ertragswert_kern.wert_ungerundet === e.vorlaeufiger_ertragswert_eur + z.barwert_eur + eigenerBog(r));
  /* Handrechnung: 1.000 €/Monat Ist, 1.100 marktueblich, 3 %, Kappung 20 %: Monate 0-2 je −100 €,
     abgezinst (1,03)^-(1/12 … 3/12) = −298,53 -> −299 €; ab Monat 3 erreicht (0,3 Jahre). */
  const KP = await_kappung;
  const hp = KP.erhoehungspfad558(12000, 13200, 3, 20, 40);
  wert('B', 'B21', 'Handbeispiel § 558: Barwert 3 Monate × −100 € bei 3 %', hp ? hp.barwert_eur : null, -299, 0);
  wert('B', 'B21', 'Handbeispiel § 558: Dauer 0,25 J. (gerundet 0,3)', hp ? hp.jahre : null, 0.3, 0);
  const hp2 = KP.erhoehungspfad558(12000, 18000, 3, 15, 40);
  pruefe('B', 'B21', 'Kappung 15 %: drei Schritte (1.150, 1.322,50, 1.500 gedeckelt) in Monat 3, 39, 75',
    !!hp2 && hp2.schritte.map((x) => x.ab_monat + ':' + x.miete_monat).join() === '3:1150,39:1322.5,75:1500', hp2 ? JSON.stringify(hp2.schritte) : '');
  const kb = KP.kappungFuer('05711000', null), kh = KP.kappungFuer('02000000', null), ke = KP.kappungFuer('05711000', 15);
  pruefe('B', 'B21', 'Kappungsgrenze: Hamburg 15 % (Verordnung), eigene Angabe geht vor', kh.pct === 15 && kh.herkunft === 'verordnung' && ke.pct === 15 && ke.herkunft === 'eigen' && (kb.pct === 20 || kb.pct === 15),
    kh.pct + ' ' + kb.pct + ' ' + ke.herkunft);
});
/* ══ v3140 · N114 · MINDERMIETE BIS ZUR RECHTLICH ZULAESSIGEN ANPASSUNG (Marcel 03.11.2026) ══
   ImmoWertA 31.(2) b) und c): bei bestehenden Wohnraummietverhaeltnissen die Vorgaben des BGB.
   Die letzte Erhoehung verschiebt die erste Anhebung (Wartefrist § 558 Abs. 1: 15 Monate) und
   wird auf die Kappungsgrenze angerechnet (§ 558 Abs. 3). Staffel/Index: kein § 558. */
fallB('B21b', () => {
  const r0 = westerfeldMit((w) => { w.ist_monat = 500; });
  const z0 = r0 && r0.ertragswert.miete_bog && r0.ertragswert.miete_bog.zeilen[0];
  /* v3150 · N114 Punkt 3 (Marcel 03.11.2026): ohne Historie ist die Kappungsreserve nicht belegt - vorsichtige
     Annahme 36 Monate (keine gesetzliche Frist) und Sensitivitaet mit dem fruehesten Termin (3 Monate, § 558b) */
  pruefe('B', 'B21b', 'ohne letzte Erhöhung: erste Anhebung nach 36 Monaten als vorsichtige Annahme benannt, Sensitivität ab Monat 3', !!z0 && z0.pfad558 && z0.pfad558.wartefrist_geprueft === false
    && z0.pfad558.schritte[0].ab_monat === 36 && z0.pfad558.vorsichtig36 === true && /vorsichtige Bewertungsannahme \(keine gesetzliche Frist\)/i.test(z0.pfad558.annahmen)
    && z0.pfad558.sensitiv && z0.pfad558.sensitiv.erste_ab_monat === 3 && z0.pfad558.sensitiv.barwert_eur > z0.barwert_eur,
    z0 && z0.pfad558 ? z0.pfad558.annahmen + ' | ' + JSON.stringify(z0.pfad558.sensitiv) : '–');
  /* letzte Erhoehung einen Monat vor dem Stichtag des Falls: erste Anhebung erst 15 Monate danach */
  const st = r0 && r0.wertermittlungsstichtag && r0.wertermittlungsstichtag.datum ? new Date(r0.wertermittlungsstichtag.datum) : null;
  const ym = (d, off) => { const t = d.getUTCFullYear() * 12 + d.getUTCMonth() + off; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const L = st ? ym(st, -1) : '2026-09';
  const r1 = westerfeldMit((w) => { w.ist_monat = 500; w.mv_letzte_erhoehung = L; w.mv_letzte_erhoehung_betrag = 20; });
  const z1 = r1 && r1.ertragswert.miete_bog && r1.ertragswert.miete_bog.zeilen[0];
  pruefe('B', 'B21b', 'letzte Erhöhung 1 Monat vor Stichtag: erste Anhebung 14 Monate nach Stichtag (15 nach der letzten)', !!z1 && z1.pfad558
    && z1.pfad558.wartefrist_geprueft && z1.pfad558.schritte[0].ab_monat === 14 && z1.pfad558.kappung_angerechnet_eur === 20,
    z1 && z1.pfad558 ? JSON.stringify(z1.pfad558.schritte.slice(0, 2)) + ' ' + z1.pfad558.erste_anhebung : '–');
  pruefe('B', 'B21b', 'belegte Historie (erste Anhebung nach 14 Monaten) → kleinere Mindermiete als die vorsichtige Annahme 36 → höherer Ertragswert', !!z1 && !!z0 && z1.barwert_eur > z0.barwert_eur
    && r1.ertragswert_kern.wert_ungerundet > r0.ertragswert_kern.wert_ungerundet, (z0 && z0.barwert_eur) + ' → ' + (z1 && z1.barwert_eur));
  const kz = r1 && (r1.ertragswert_kern.staffel || []).find((x) => /Merkmal: Mietabweichung/.test(x.pos));
  pruefe('B', 'B21b', 'Rechenweg-Zeile „Mindermiete bis zur rechtlich zulässigen Anpassung" mit erster Anhebung und Barwert', !!kz
    && /Mindermiete bis zur rechtlich zulässigen Anpassung/.test(kz.detail || '') && /erste ab \d{2}\/\d{4}/.test(kz.detail || '') && /Barwert/.test(kz.detail || ''), kz ? kz.detail : '–');
  /* ohne Betrag, letzte Erhoehung im Drei-Jahres-Fenster: Kappung erst, wenn sie herausfaellt (36 Monate) */
  const r2 = westerfeldMit((w) => { w.ist_monat = 500; w.mv_letzte_erhoehung = L; });
  const z2 = r2 && r2.ertragswert.miete_bog && r2.ertragswert.miete_bog.zeilen[0];
  pruefe('B', 'B21b', 'ohne Betrag: erste Anhebung 35 Monate nach Stichtag, benannt', !!z2 && z2.pfad558 && z2.pfad558.schritte[0].ab_monat === 35
    && z2.pfad558.kappung_basis_unbekannt === true && z2.barwert_eur <= z1.barwert_eur, z2 && z2.pfad558 ? z2.pfad558.schritte[0].ab_monat + ' / ' + z2.barwert_eur : '–');
  /* Staffelmiete: kein § 558-Pfad, nichts erfunden -> offen mit Grund */
  const r3 = westerfeldMit((w) => { w.ist_monat = 500; w.mv_art = 'staffel'; });
  const b3 = r3 && r3.ertragswert.miete_bog;
  pruefe('B', 'B21b', 'Staffelmiete: kein § 558-Pfad, nicht angesetzt, Grund § 557a', !!b3 && b3.n_angesetzt === 0 && /557a/.test(b3.zeilen[0].grund || ''), b3 ? b3.zeilen[0].grund : '–');
});
fallB('B21c', () => {
  /* Dieselbe Terminregel wie frontend/js/mietpotenzial-kern.js mhTermine() - die ECHTE Datei */
  const req = nodeModule.createRequire(import.meta.url);
  const MP = req(path.join(WURZEL, 'frontend/js/mietpotenzial-kern.js'));
  const KP = await_kappung, st = new Date(Date.UTC(2026, 9, 1));
  const faelle = ['2020-03', '2024-11', '2025-07', '2025-10', '2026-01', '2026-06', '2026-09', '2026-10'];
  const abw = faelle.filter((L) => {
    const t = MP.mhTermine({ art: '558', letzte: L, heute: '2026-10' });
    const p = KP.erhoehungspfad558(12000, 15000, 3, 20, 40, { stichtag: st, letzte: L, letzteBetragMonat: 1 });
    return !p || p.erste_anhebung !== String(t.wirksam_ab).slice(0, 7);
  });
  pruefe('B', 'B21c', 'Wartefrist im Backend = mhTermine() im Frontend (' + faelle.length + ' Daten)', abw.length === 0, abw.join(', '));
});
fallB('B22', () => {
  /* WE 1 mit 1.100 €/Monat (11,28 €/m²) ueber dem Band: Mehrertrag */
  const r1 = westerfeldMit((w) => { w.ist_monat = 1100; w.mv_abw_jahre = 5; }), b1 = r1 && r1.ertragswert.miete_bog;
  pruefe('B', 'B22', 'Overrent mit „erwartet noch 5 Jahre" (unbelegt) → nur Szenario', !!b1 && b1.n_angesetzt === 0 && b1.zeilen[0].art === 'overrent'
    && /belegter Vertragslaufzeit/.test(b1.zeilen[0].grund || ''));
  const r2 = westerfeldMit((w) => { w.ist_monat = 1100; w.mv_befristet_bis = '2029-10-21'; }), b2 = r2 && r2.ertragswert.miete_bog;
  const z = b2 && b2.zeilen[0];
  pruefe('B', 'B22', 'Overrent mit Befristung bis 21.10.2029 → 3 Jahre angesetzt', !!z && z.angesetzt && z.jahre === 3 && z.jahre_quelle === 'befristung' && z.barwert_eur > 0);
  wert('B', 'B22', 'boG = Mehrertrag × Barwertfaktor (2,5 % / 3 J.)', z ? z.barwert_eur : null, barwertAbweichung(z ? z.differenz_jahr : 0, r2.ertragswert.liegenschaftszins_pct, 3), 0);
});
fallB('B23', () => {
  const L0 = ccFall('demo2leer');
  const L1 = ccFall('demo2leer', (a) => { const w = a[0].einheiten_miete.find((x) => x.leer); w.leer_abzug = true; w.leer_monate = 6; w.herrichtung_eur = 5000; });
  const e0 = L0 && L0.ertragswert, e1 = L1 && L1.ertragswert;
  pruefe('B', 'B23', 'ohne Option: kein Leerstandsabzug', !!e0 && !e0.leerstand_bog && !(L0.ertragswert_kern.staffel || []).some((s) => /Merkmal: Leerstand/.test(s.pos)));
  const z = e1 && e1.leerstand_bog && e1.leerstand_bog.zeilen[0];
  const anker = e1 ? e1.miete_stufe.qm : null, wfl = L1 ? L1.ertragswert.miete_aufteilung.einheiten.find((x) => x.herkunft === 'leer_marktueblich').wfl : null;
  wert('B', 'B23', 'mit Option: Mietausfall 6 Monate = Marktmiete × Fläche × 6', z ? z.mietausfall_eur : null, Math.round(Math.round(anker * wfl * 12) / 12 * 6), 0);
  wert('B', 'B23', 'Ertragswert (ungerundet) = vorläufig − Mietausfall − 5.000 Herrichtung', L1 ? L1.ertragswert_kern.wert_ungerundet : null,
    e1 ? e1.vorlaeufiger_ertragswert_eur - z.mietausfall_eur - 5000 + eigenerBog(L1) : null, 0);
  pruefe('B', 'B23', 'zweite leere Wohnung ohne Abzug → weiter „vorläufig"', !!e1 && e1.vorlaeufig_vor_bog === true);
});
fallB('B24', () => {
  /* E4 · Stufe N mit Spanne (Halbbreite MFH 1,16 Pp, lzs-naeherung.json) */
  const r = ccFall('westerfeld_body', (a) => { a[4].lzs_stufe = 'N'; a[4].lzs_pct = 3.45; a[4].lzs_formel = { spanne_p80_pp: 1.16 }; });
  const s = r && r.ertragswert.lzs_spanne;
  pruefe('B', 'B24', 'Stufe N: Spanne 2,29–4,61 % und Ertragswert an beiden Rändern', !!s && s.von_pct === 2.29 && s.bis_pct === 4.61
    && s.ertragswert_von_eur < r.ertragswert.value_eur && s.ertragswert_bis_eur > r.ertragswert.value_eur
    && /8 von 10 amtlichen Zinssätzen vergleichbarer Objekte/.test(s.text), s ? s.text : 'keine Spanne');
  const k = ertragswert(Object.assign({}, r._ertragswertEingabe.ein, { lzs_pct: 4.61 }), r._ertragswertEingabe.bodenwert);
  wert('B', 'B24', 'unterer Rand = derselbe Kern mit 4,61 %', s ? s.ertragswert_von_eur : null, k.wert, 0);
  const r2 = ccFall('westerfeld_body', (a) => { a[4].lzs_stufe = 'N'; a[4].lzs_pct = 3.45; a[4].lzs_formel = {}; });
  pruefe('B', 'B24', 'ohne Spannenfelder entfällt die Spanne still', !!r2 && r2.ertragswert.available && r2.ertragswert.lzs_spanne === undefined);
});
fallB('B8b', () => {
  /* Prompt-Test 8: die Abweichung steht schon als eigener boG im Objekt -> keine Doppelzaehlung */
  const r = westerfeldMit((w, a) => { w.ist_monat = 500; w.mv_abw_jahre = 5; a[4].bog_eur = -20000; a[4].bog_grund = 'Mietabweichung WE 1 (Underrent), eigene Berechnung'; });
  const e = r && r.ertragswert;
  pruefe('B', 'B8b', 'eigener boG mit Mietbezug → berechnete Mietabweichung nicht zusätzlich', !!e && e.bog_doppelt_vermieden === true
    && !(r.ertragswert_kern.staffel || []).some((s) => /Merkmal: Mietabweichung/.test(s.pos))
    && r.ertragswert_kern.wert_ungerundet === e.vorlaeufiger_ertragswert_eur - 20000
    && (r.notes || []).some((n) => /nur einmal berücksichtigt/.test(n)));
});

/* ══ v2660 · E7 · VERGLEICHSWERT AUS DEM IMMOBILIENRICHTWERT (B30–B34) ══════
   Eingefrorene IRW-Abrufe in der Falldatei (ebene_b.B30/B31.irw_eingefroren), gerechnet
   ueber den ECHTEN CrossCheckService; die Sollzahl kommt aus dem ECHTEN Kern
   (vergleichswertIrw) mit denselben Merkmalen bzw. aus irw-pruefen --live (329.932 €). */
let VIRW = null;
try { VIRW = await lade('lib/vergleichswert_irw.js'); } catch (e) { VIRW = null; }
const irwB30 = F.ebene_b.B30 && F.ebene_b.B30.irw_eingefroren;
const irwB31 = F.ebene_b.B31 && F.ebene_b.B31.irw_eingefroren;
fallB('B30', () => {
  if (!irwB30 || !VIRW) return pruefe('B', 'B30', 'eingefrorener IRW / Kern', false, 'fehlt');
  const alt = ccFall('loehner');
  const r = ccFall('loehner', (a) => { a[4].irw = klon(irwB30); });
  const v = r && r.vergleichswert_irw, c = r && r.comparison;
  wert('B', 'B30', 'Vergleichswert Löhner Str. 278 (IRW 1.700 × 0,833 × 233 m²)', v && v.verfuegbar ? v.vergleichswert_eur : null, 329932, 0);
  wert('B', 'B30', 'angepasster Richtwert €/m²', v && v.verfuegbar ? v.wert_qm : null, 1416, 0);
  pruefe('B', 'B30', 'Stufe A, Rechenweg Zeile für Zeile (IRW, 7 Koeffizienten, = angepasst, × Fläche, = Vergleichswert)',
    !!v && v.stufe === 'A' && v.rechenweg.length === 11 && /Immobilienrichtwert/.test(v.rechenweg[0].pos) && v.rechenweg[10].pos === '= Vergleichswert',
    v ? v.rechenweg.map((z) => z.pos).join(' | ') : '');
  pruefe('B', 'B30', 'comparison: Bezeichnung „Vergleichswert (§ 24 ImmoWertV, Immobilienrichtwert)", Basis Kaufpreise',
    !!c && c.vergleichswert_eur === 329932 && c.bezeichnung === 'Vergleichswert (§ 24 ImmoWertV, Immobilienrichtwert)'
    && c.basis === 'kaufpreise' && c.basis_art === 'immobilienrichtwert', c ? c.bezeichnung + ' ' + c.vergleichswert_eur : '');
  pruefe('B', 'B30', 'Marktpreisindikation bleibt getrennt (angebotswert_eur unverändert)',
    !!c && !!alt && c.angebotswert_eur === alt.comparison.angebotswert_eur && alt.comparison.bezeichnung === 'Marktpreisindikation aus Angebotspreisen');
  pruefe('B', 'B30', 'EFH/ZFH mit amtlichem Sachwertfaktor: Sachwert führt, Vergleichswert zweites Verfahren',
    !!r && r.verfahrenswahl.verfahren === 'sachwert' && (r.verfahrenswahl.weitere || []).includes('vergleichswert'), JSON.stringify(r && r.verfahrenswahl.weitere));
  pruefe('B', 'B30', 'Quellennachweis nennt Immobilienrichtwert und Umrechnungskoeffizienten mit Link',
    !!r && (r.quellen_nachweis || []).some((q) => q.kennzahlen.includes('Immobilienrichtwert und Umrechnungskoeffizienten') && /LGDIR_2_0531000_2026/.test(q.url || '')));
  wert('B', 'B30', 'Ertragswert unverändert', r ? r.ertragswert.value_eur : null, alt ? alt.ertragswert.value_eur : NaN, 0);
  wert('B', 'B30', 'Sachwert unverändert', r ? r.sachwert.value_eur : null, alt ? alt.sachwert.value_eur : NaN, 0);
});
fallB('B31', () => {
  if (!irwB31 || !VIRW) return pruefe('B', 'B31', 'eingefrorener IRW / Kern', false, 'fehlt');
  const essen = { address: 'Rüttenscheider Str. 120, 45131 Essen', units: 9, living_area: 75, build_year: 1975, standardstufe: 3,
    balcony_area: 6, garages: 0, outdoor_parking: 0, usage_type: 'vermietet', floor: 2 };
  const r = ccFall('huellhorst', (a) => { a[4].irw = klon(irwB31); Object.assign(a[0], essen); });
  const v = r && r.vergleichswert_irw;
  const soll = VIRW.vergleichswertIrw({ irw: klon(irwB31), objekt: VIRW.objektAusRef(Object.assign({ property_type: 'wohnung' }, essen)) });
  pruefe('B', 'B31', 'Kern rechnet (Essen ETW: Baujahr, Standard, Vermietung, Stellplatz, Balkon, Einheiten, Fläche)', !!soll.verfuegbar, soll.hinweis || '');
  wert('B', 'B31', 'Vergleichswert ETW Essen = Kern mit denselben Merkmalen', v && v.verfuegbar ? v.vergleichswert_eur : null, soll.vergleichswert_eur, 0);
  pruefe('B', 'B31', 'ETW mit IRW: Vergleichswert führt, Ertragswert zweites',
    !!r && r.verfahrenswahl.verfahren === 'vergleichswert' && (r.verfahrenswahl.weitere || []).includes('ertragswert') && r.ertragswert.available,
    r ? r.verfahrenswahl.verfahren : '');
  pruefe('B', 'B31', 'Stellplätze nicht im IRW: Hinweis steht', !!v && (v.hinweise || []).some((h) => /Stellplätze/.test(h)));
});
fallB('B32', () => {
  const r = ccFall('huellhorst');
  pruefe('B', 'B32', 'Hüllhorst (nicht beschlossen): kein Vergleichswert, Marktpreisindikation, Wahl wie bisher',
    !!r && !r.vergleichswert_irw && r.comparison.basis === 'angebote' && r.comparison.bezeichnung === 'Marktpreisindikation aus Angebotspreisen'
    && r.verfahrenswahl.waere === 'sachwert' && !(r.quellen_nachweis || []).some((q) => /Immobilienrichtwert/.test(q.kennzahlen.join())));
});
fallB('B33', () => {
  if (!irwB30) return;
  const ohneMod = ccFall('loehner', (a) => { a[4].irw = klon(irwB30); a[0].mod_punkte = null; });
  const v = ohneMod && ohneMod.vergleichswert_irw;
  pruefe('B', 'B33', 'ohne Modernisierungspunkte: kein Wert, merkmal_fehlt, Ort der Angabe, Weg zur Umrechnungsvorschrift',
    !!v && v.verfuegbar === false && v.grund === 'merkmal_fehlt' && v.fehlt.includes('modernisierung')
    && /Anlage 2, Reiter Objekt/.test(v.fehlt_text.join()) && /LGDIR_2_0531000_2026/.test((v.weg || {}).url || ''), v ? v.hinweis_kunde : '');
  pruefe('B', 'B33', 'dann zurück zur Marktpreisindikation, Verfahrenswahl wie ohne IRW',
    ohneMod.comparison.basis === 'angebote' && !(ohneMod.verfahrenswahl.weitere || []).length && (ohneMod.notes || []).some((n) => /fehlt die Angabe: Modernisierung/.test(n)));
  const ohneKeller = ccFall('loehner', (a) => { a[4].irw = klon(irwB30); a[0].nhk_typ = null; a[0].keller_dg = null; });
  pruefe('B', 'B33', 'ohne NHK-Typ/Unterkellerung: Keller fehlt (nicht vorbelegt)',
    !!ohneKeller && ohneKeller.vergleichswert_irw.grund === 'merkmal_fehlt' && ohneKeller.vergleichswert_irw.fehlt.join() === 'keller');
  const o = VIRW.objektAusRef({ property_type: 'haus', build_year: 1964, living_area: 233 });
  pruefe('B', 'B33', 'objektAusRef erfindet nichts (nur Baujahr und Fläche)', JSON.stringify(o) === '{"baujahr":1964,"wohnflaeche":233}', JSON.stringify(o));
  const o2 = VIRW.objektAusRef({ property_type: 'haus', property_subtype: 'dhh', nhk_typ: '2.21', usage_type: 'eigennutzung', floor: 0 });
  pruefe('B', 'B33', 'NHK 2.21 + DHH: ohne Keller, Doppelhaushälfte; Eigennutzung = unvermietet; Etage nur bei ETW',
    o2.keller === false && o2.anbauweise === 'doppelhaushaelfte' && o2.vermietet === false && o2.geschoss === undefined, JSON.stringify(o2));
});
fallB('B34', () => {
  if (!irwB30 || !VIRW) return;
  const dhh = { property_type: 'haus', property_subtype: 'dhh', nhk_typ: '2.12', build_year: 1964, living_area: 140, plot_area: 400,
    standardstufe: 3, mod_punkte: 1 };
  const a = VIRW.vergleichswertIrw({ irw: klon(irwB30), objekt: VIRW.objektAusRef(dhh), ersatz_teilmarkt: true });
  pruefe('B', 'B34', 'Herford: DHH über die EFH-Umrechnung (Anbauweise geführt) rechnet', a.verfuegbar === true
    && a.faktoren.some((f) => f.id === 'anbauweise' && Math.abs(f.uk - 0.931) < 1e-9), a.verfuegbar ? 'Anbauweise ' + a.faktoren.find((f) => f.id === 'anbauweise').uk : a.hinweis);
  const saetze = VIRW.ladeSaetze().filter((s) => s.gasl === '31000' && s.zweig === 'efh_zfh')
    .map((s) => Object.assign(klon(s), { formel: Object.assign(klon(s.formel), { merkmale: s.formel.merkmale.filter((m) => m.id !== 'anbauweise') }) }));
  const b = VIRW.vergleichswertIrw({ irw: klon(irwB30), objekt: VIRW.objektAusRef(dhh), ersatz_teilmarkt: true, saetze });
  pruefe('B', 'B34', 'ohne Anbauweise in der Umrechnung: kein Wert (grund teilmarkt)', b.verfuegbar === false && b.grund === 'teilmarkt', b.grund);
});

/* ══ v2670 · GARAGE IM NORMOBJEKT (B36) ═══════════════════════════════════════
   Marcel 21.10.2026: enthaelt das Normobjekt eine Garage und das Objekt keine, wird
   abgezogen - nur in der Hoehe des Ausschusses. Herford EFH/ZFH: Zeitwertspanne
   5.000-15.000 € (Oertliche Fachinformationen 2026, S. 3) -> Untergrenze 5.000 €. */
fallB('B36', () => {
  if (!irwB30) return pruefe('B', 'B36', 'eingefrorener IRW', false, 'fehlt');
  const mit = ccFall('loehner', (a) => { a[4].irw = klon(irwB30); });
  const ohne = ccFall('loehner', (a) => { a[4].irw = klon(irwB30); a[0].garages = 0; a[0].outdoor_parking = 0; });
  const unb = ccFall('loehner', (a) => { a[4].irw = klon(irwB30); a[0].garages = null; a[0].outdoor_parking = null; });
  const vm = mit && mit.vergleichswert_irw, vo = ohne && ohne.vergleichswert_irw, vu = unb && unb.vergleichswert_irw;
  wert('B', 'B36', 'Löhner mit Garage: Vergleichswert wie B30 (kein Abzug)', vm && vm.verfuegbar ? vm.vergleichswert_eur : null, 329932, 0);
  // v2671: Mitte der Spanne statt Untergrenze (vorher v2670: 324.932)
  wert('B', 'B36', 'Löhner ohne Garage: 329.932 − 10.000 (Mitte der Spanne 5.000–15.000 des Ausschusses)', vo && vo.verfuegbar ? vo.vergleichswert_eur : null, 319932, 0);
  pruefe('B', 'B36', 'ohne Garage: Rechenweg-Zeile „Garage des Normobjekts" −10.000 mit Spanne und Seite',
    !!vo && vo.rechenweg.some((z) => /Garage des Normobjekts/.test(z.pos) && z.wert === -10000 && /Mitte.*5\.000 € bis 15\.000 €.*S\. 3/.test(z.detail)),
    vo ? (vo.rechenweg.find((z) => /Garage/.test(z.pos)) || {}).detail : '');
  wert('B', 'B36', 'Garage nicht angegeben: kein Abzug', vu && vu.verfuegbar ? vu.vergleichswert_eur : null, 329932, 0);
  pruefe('B', 'B36', 'Garage nicht angegeben: Hinweis mit Betrag und Ort der Angabe',
    !!vu && (vu.hinweise || []).some((h) => /nicht angegeben/.test(h) && /10\.000 €/.test(h)));
});

/* ══ v2670 · MIETPREISUEBERSICHT JENSEITS DER GROESSENTABELLE (B35) ══════════
   Marcel 21.10.2026: ueber 140 m² die oberste Groessenklasse ansetzen (nicht
   fortrechnen) und kennzeichnen; unten genauso (unter 50 m² die unterste).
   Vorher (v2600): ausserhalb der Tabelle „nicht fuehrend", Anker = Ø Miete des Satzes. */
let MM = null;
try { MM = await lade('lib/mietmodell_nrw.js'); } catch (e) { MM = null; }
fallB('B35', () => {
  if (!MM) return pruefe('B', 'B35', 'mietmodell_nrw geladen', false, 'fehlt');
  const mm = (wfl) => MM.marktmiete({ gemeinde: 'Hüllhorst', baujahr: 1968, wohnflaeche_qm: wfl, ags: '05770016',
    modernisierung_klasse: 4, wohnlage: 'mittel', stichtag_jahr: 2026 });
  const g165 = mm(165), g140 = mm(140), g40 = mm(40), g50 = mm(50), g100 = mm(100);
  wert('B', 'B35', '165 m²: Miete = oberste Klasse (140 m²)', g165.miete_qm, g140.miete_qm, 0);
  wert('B', 'B35', '165 m²: 6,54 × 0,9 × 0,82 = 4,83 €/m²', g165.miete_qm, 4.83, 0);
  pruefe('B', 'B35', '165 m²: führend, gekennzeichnet „Wohnfläche über der Tabelle, oberste Größenklasse angesetzt"',
    g165.fuehrend === true && g165.ausserhalb_tabelle === true && g165.groessenklasse === 'oberste'
    && /^Wohnfläche über der Tabelle, oberste Größenklasse angesetzt/.test(g165.ausserhalb_hinweis || '')
    && /oberste Größenklasse 140 m²/.test(g165.staffel[2].pos), g165.ausserhalb_hinweis || '');
  wert('B', 'B35', '40 m²: Miete = unterste Klasse (50 m²)', g40.miete_qm, g50.miete_qm, 0);
  pruefe('B', 'B35', '40 m²: führend, Faktor 1,20, „unterste Größenklasse angesetzt"',
    g40.fuehrend === true && g40.groessenklasse === 'unterste' && g40.staffel[2].faktor === 1.2
    && /^Wohnfläche unter der Tabelle, unterste Größenklasse angesetzt/.test(g40.ausserhalb_hinweis || ''), g40.ausserhalb_hinweis || '');
  pruefe('B', 'B35', '100 m² (in der Tabelle): kein Vermerk, Faktor 0,94',
    g100.fuehrend === true && g100.ausserhalb_tabelle === false && g100.ausserhalb_hinweis === null && g100.staffel[2].faktor === 0.94);
  const r = ccFall('huellhorst');
  const e = r && r.ertragswert;
  pruefe('B', 'B35', 'Hüllhorst 165 m²: Anker amtlich 4,83, Etikett gekennzeichnet, Ist 10,00 über dem Band -> 4,83',
    !!e && e.miete_stufe.code === 'amtlich' && e.miete_stufe.qm === 4.83
    && /oberste Größenklasse angesetzt/.test(e.miete_stufe.etikett) && /oberste Größenklasse/.test(e.miete_stufe.groessenklasse_hinweis || ''),
    e ? e.miete_stufe.etikett : '');
  wert('B', 'B35', 'Hüllhorst Ertragswert (v2600: 239.000)', e ? e.value_eur : null, 218000, 0);
});

/* ══ v2770 · AUS DEM VERKEHRSWERT-MODUL V4.2.6 UEBERNOMMEN (B40-B42) ═════════
   B40 Mapper: je Gewerbeeinheit Ist, Markt, Vertragslaufzeit.
   B41 Wohn- und Geschaeftshaus (Demo-MFH, WE 6 als Laden): Mietabweichung Gewerbe
       mit Befristung als boG (E2-Regeln je Mietverhaeltnis), ohne Laufzeit Szenarien.
   B42 § 29 als Gegenrechnung am Demo-MFH: Wert bleibt § 28, Differenz nur Rundung. */
const DPM = (await lade('services/DealPilotObjectMapper.js')).DealPilotObjectMapper;
fallB('B40', () => {
  const ri = DPM.reportInput({ data: { objart: 'MFH', wfl: 378, _mfh_einheiten: [
    { nr: 'WE 1', art: 'wohnen', wfl: 310, ist: 2265 },
    { nr: 'Laden', art: 'gewerbe', nutzung_gew: 'buero_praxis_laden', wfl: 68, ist: 700, markt_qm: 8, mv_befristet_bis: '2031-10-21' },
    { nr: 'Büro leer', art: 'gewerbe', nutzung_gew: 'buero_praxis_laden', wfl: 50, status: 'leer', markt_qm: 7 }] } });
  const g = ri && ri.gewerbe, z = g && g.einheiten;
  pruefe('B', 'B40', 'nur die vermietete Gewerbeeinheit mit beiden Mieten', !!z && z.length === 1 && z[0].nr === 'Laden'
    && z[0].ist_jahr === 8400 && z[0].markt_jahr === 6528 && z[0].mv_befristet_bis === '2031-10-21', JSON.stringify(z));
});
const gewDemo = (ge) => (a) => {
  a[0].gewerbe = { n_gewerbe: 1, n_wohnen: 5, wfl_wohnen: 310, wfl_gewerbe: 68, flaechen: { buero_praxis_laden: 68 },
    ist_jahr: ge.ist_jahr, markt_jahr: 6528, markt_vollstaendig: true, leer_ohne_markt: 0, ohne_nutzung_qm: 0,
    wohnen_ist_jahr: 27180, wohnen_leer: 0, einheiten: [Object.assign({ nr: 'Laden', markt_jahr: 6528 }, ge)] };
};
fallB('B41', () => {
  const r = ccFall('demo', gewDemo({ ist_jahr: 8400, mv_befristet_bis: '2031-10-21' })), e = r && r.ertragswert;
  const b = e && e.miete_bog, z = b && b.zeilen[0];
  pruefe('B', 'B41', 'Overrent Laden mit Befristung bis 21.10.2031 → 5 Jahre angesetzt', !!z && z.angesetzt && z.art === 'overrent'
    && z.jahre === 5 && z.jahre_quelle === 'befristung' && b.gewerbe === true, z ? JSON.stringify(z).slice(0, 120) : JSON.stringify(e).slice(0, 120));
  wert('B', 'B41', 'boG = (8.400 − 6.528) × Barwertfaktor (Zins des Kerns / 5 J.)', z ? z.barwert_eur : null, barwertAbweichung(1872, e.liegenschaftszins_pct, 5), 0);
  const kz = r && (r.ertragswert_kern.staffel || []).find((s) => /Merkmal: Mietabweichung Gewerbe/.test(s.pos));
  pruefe('B', 'B41', 'eigene boG-Zeile „Mietabweichung Gewerbe", Ertragswert = vorläufig + boG', !!kz && kz.wert === z.barwert_eur
    && r.ertragswert_kern.wert_ungerundet === e.vorlaeufiger_ertragswert_eur + z.barwert_eur + eigenerBog(r));
  // v2790: 5.000 (−23,4 %, ausserhalb des Bandes); vorher v2770: 6.000 (−8,1 %, seit v2790 im Band -> B43)
  const r2 = ccFall('demo', gewDemo({ ist_jahr: 5000 })), e2 = r2 && r2.ertragswert, b2 = e2 && e2.miete_bog;
  pruefe('B', 'B41', 'Underrent ohne Laufzeit → nur Szenarien 3/5/10, vorläufig, Satz „je Gewerbeeinheit"', !!b2 && b2.n_angesetzt === 0
    && b2.szenarien.map((s) => s.jahre).join() === '3,5,10' && e2.vorlaeufig_vor_bog === true
    && (r2.notes || []).some((n) => /Restlaufzeit je Gewerbeeinheit/.test(n)));
  const r3 = ccFall('demo', gewDemo({ ist_jahr: 6528 })), e3 = r3 && r3.ertragswert;
  pruefe('B', 'B41', 'Ist = Markt → kein boG, nicht vorläufig', !!e3 && !e3.miete_bog && e3.vorlaeufig_vor_bog === false);
});
fallB('B42', () => {
  const r = ccFall('demo'), k = r && r.ertragswert_kern, v = k && k.vereinfacht;
  pruefe('B', 'B42', '§ 29 Gegenrechnung vorhanden, Wert bleibt § 28', !!v && k.wert === r.ertragswert.value_eur);
  pruefe('B', 'B42', 'Differenz § 29 − § 28 nur aus Rundung der Faktoren (< 0,1 %)', !!v && Math.abs(v.differenz_zu_28_eur) < 0.001 * k.wert_ungerundet,
    v ? 'Differenz ' + v.differenz_zu_28_eur + ' €' : '');
});

/* ══ v2790 · MARCELS SIEBEN ENTSCHEIDUNGEN VOM 22.10.2026 (B43-B48) ══════════════
   B43 Punkt 1  Band ±20 % auch fuer Gewerbe (Anker Marktmiete der Einheit bzw. Ø Miete
                des Gewerbe-Zinssatzes)
   B44 Punkt 2  boG auf der Reinertragsdifferenz (Muster EW-RL Anl. 3 Bsp. 1, A-E6)
   B45 Punkt 3  Stellplaetze im reinen Gewerbeobjekt: Mietausfall 4 %, Verwaltung je Stellplatz
   B46 Punkt 4  Instandhaltung Gewerbe exakt (Anteil der Wohn-Instandhaltung zum Stichtag)
   B47 Punkt 5  kein gewogener Zins: bei Mischnutzung zuerst der WGH-Satz (wgh/ggg)
   B48 Punkt 6  Gewerbe ohne Nutzungsart: kein Ertragswert, Grund + Nachfrage */
const zeileK = (k, re) => { const z = ((k && k.staffel) || []).find((s) => re.test(s.pos)); return z ? z.wert : null; };
fallB('B43', () => {
  const im = ccFall('demo', gewDemo({ ist_jahr: 6000 })), eI = im && im.ertragswert;
  pruefe('B', 'B43', 'Laden Ist 6.000 (−8,1 %) im Band: kein boG, nicht vorläufig, Band-Zeile ist_im_band',
    !!eI && !eI.miete_bog && eI.vorlaeufig_vor_bog === false && im.gewerbe_band && im.gewerbe_band.zeilen[0].herkunft === 'ist_im_band');
  wert('B', 'B43', 'Rohertrag Gewerbe = Ist 6.000 (vorher v2770: Markt 6.528)', zeileK(im.ertragswert_kern, /^Rohertrag Gewerbe/), 6000, 0);
  const p7 = ccFall('demo', gewDemo({ ist_jahr: 7000 }));
  wert('B', 'B43', 'Laden Ist 7.000 (+7,2 %) im Band: Rohertrag Gewerbe 7.000', zeileK(p7.ertragswert_kern, /^Rohertrag Gewerbe/), 7000, 0);
  const au = ccFall('demo', gewDemo({ ist_jahr: 8400, mv_befristet_bis: '2031-10-21' }));
  wert('B', 'B43', 'Laden Ist 8.400 (+28,7 %) außerhalb: Rohertrag Gewerbe = Markt 6.528', zeileK(au.ertragswert_kern, /^Rohertrag Gewerbe/), 6528, 0);
  pruefe('B', 'B43', 'Grenze: +20 % genau (7.834) im Band, +20,1 % (7.841) außerhalb',
    CCS.gewerbeNachBand({ markt_jahr: 6528, einheiten: [{ ist_jahr: 7833.6, markt_jahr: 6528 }] }).zeilen[0].herkunft === 'ist_im_band'
    && CCS.gewerbeNachBand({ markt_jahr: 6528, einheiten: [{ ist_jahr: 7841, markt_jahr: 6528 }] }).zeilen[0].herkunft === 'ueber_band');
  /* reines Gewerbeobjekt ohne Marktmiete je Einheit: Anker = Ø Miete des Gewerbe-Zinssatzes */
  const gewAnker = (monat) => (a) => { a[0].property_type = 'gewerbe'; a[0].gewerbe_art = 'buero'; a[0].gewerbe = null;
    a[0].monthly_net_rent = monat; a[0].vacancy = false; a[0].garages = 0; a[0].outdoor_parking = 0;
    Object.assign(a[4], { lzs_pct: 5, lzs_zweig: 'gewerbe', lzs_aus_register: true, lzs_stufe: 'A', lzs_modellansaetze: { marktmiete_eur_qm: 7.5 } }); };
  const gi = ccFall('demo', gewAnker(2600)), gE = gi && gi.ertragswert;
  pruefe('B', 'B43', 'Gewerbeobjekt Ist 6,88 €/m² im Band um Ø 7,50 des Satzes: Ist angesetzt, nicht indikativ',
    !!gE && gE.available && gE.gewerbe_herkunft === 'anker_lzs' && gE.indikativ === false && gE.gewerbe_band.herkunft === 'ist_im_band', gE ? gE.gewerbe_herkunft + '/' + gE.indikativ : '');
  wert('B', 'B43', 'Gewerbeobjekt im Band: Rohertrag = Ist 31.200 (vorher v2770: Ist ungeprüft, indikativ)', gE ? gE.rohertrag_pa_eur : null, 31200, 0);
  const ga = ccFall('demo', gewAnker(2000)), gA = ga && ga.ertragswert;
  wert('B', 'B43', 'Gewerbeobjekt Ist 5,29 €/m² außerhalb: Rohertrag = 7,50 × 378 × 12', gA ? gA.rohertrag_pa_eur : null, 34020, 0);
  pruefe('B', 'B43', 'außerhalb ohne Vertragslaufzeit: Szenarien 3/5/10, vorläufig', !!gA && gA.vorlaeufig_vor_bog === true
    && gA.miete_bog && gA.miete_bog.n_offen === 1 && gA.miete_bog.offen_differenz_jahr === 24000 - 34020);
  const gu = ccFall('demo', (a) => { gewAnker(2600)(a); a[4].lzs_modellansaetze = null; }), gU = gu && gu.ertragswert;
  pruefe('B', 'B43', 'ohne Ø Miete im Satz: wie bisher Ist-Miete, indikativ', !!gU && gU.gewerbe_herkunft === 'ist_ungeprueft' && gU.indikativ === true);
});
fallB('B44', () => {
  const r = ccFall('demo', gewDemo({ ist_jahr: 8400, mv_befristet_bis: '2031-10-21' })), b = r && r.ertragswert && r.ertragswert.miete_bog;
  pruefe('B', 'B44', 'boG-Basis = Reinertragsdifferenz (BWK in beiden Ansätzen gleich, EW-RL Anl. 3 Bsp. 1)', !!b && b.basis === 'reinertragsdifferenz'
    && /Reinertr/.test(b.basis_text) && /Beispiel 1/.test(b.basis_text));
  const kz = (r.ertragswert_kern.staffel || []).find((s) => /Merkmal: Mietabweichung Gewerbe/.test(s.pos));
  pruefe('B', 'B44', 'Rechenweg nennt die Reinertragsdifferenz', !!kz && /^Reinertragsdifferenz je Jahr/.test(kz.detail || ''), kz ? kz.detail : '');
  wert('B', 'B44', 'Betrag unverändert: 1.872 €/Jahr × Barwertfaktor 5 J. (Muster: BWK gleich -> Reinertrags- = Rohertragsdifferenz)',
    b && b.zeilen[0] ? b.zeilen[0].barwert_eur : null, barwertAbweichung(1872, r.ertragswert.liegenschaftszins_pct, 5), 0);
});
const gewObjekt = (extra = {}, art = 'buero') => (a) => {
  a[0].property_type = 'gewerbe'; a[0].gewerbe_art = art; a[0].garages = 2; a[0].outdoor_parking = 0;
  a[0].gewerbe = Object.assign({ n_gewerbe: 2, n_wohnen: 0, wfl_wohnen: 0, wfl_gewerbe: 378, flaechen: { buero_praxis_laden: 200, lager_logistik: 178 },
    markt_jahr: 26400, markt_vollstaendig: true, leer_ohne_markt: 0, ohne_nutzung_qm: 0, wohnen_ist_jahr: 0, wohnen_leer: 0, ist_jahr: 27000,
    einheiten: [{ nr: 'Büro', ist_jahr: 21000, markt_jahr: 19200 }, { nr: 'Lager', ist_jahr: 6000, markt_jahr: 7200 }] }, extra);
  Object.assign(a[4], { lzs_pct: 5, lzs_zweig: 'gewerbe', lzs_aus_register: true, lzs_stufe: 'A', stellplatz_miete_monat: 50, lzs_modellansaetze: null });
};
fallB('B45', () => {
  const r = ccFall('demo', gewObjekt()), k = r && r.ertragswert_kern;
  /* Büro +9,4 %, Lager −16,7 %: beide im Band -> Gewerbe 27.000; Stellplätze 2 × 50 × 12 = 1.200 */
  wert('B', 'B45', 'Rohertrag 27.000 + 1.200 Stellplätze', r && r.ertragswert ? r.ertragswert.rohertrag_pa_eur : null, 28200, 0);
  wert('B', 'B45', 'Mietausfallwagnis 4 % auf alles, auch Stellplätze (vorher v2789: 26.400 × 4 % + 1.200 × 2 % = 1.080)', zeileK(k, /^Mietausfallwagnis/), 1128, 0);
  wert('B', 'B45', 'Verwaltung 3 % × 27.000 + 2 × 48 € (Anlage 3, Garage 2026)', zeileK(k, /^Verwaltungskosten/), 810 + 96, 0);
  pruefe('B', 'B45', 'Zeile und Hinweis nennen die Stellplätze wie Gewerbe', /Stellplätze wie Gewerbe/.test(((k.staffel || []).find((s) => /^Mietausfallwagnis/.test(s.pos)) || {}).pos || '')
    && (k.hinweise || []).some((h) => /4 % auch auf die Stellplätze/.test(h)));
  const w = ccFall('demo', (a) => { gewDemo({ ist_jahr: 6528 })(a); a[0].garages = 2; a[4].stellplatz_miete_monat = 50; });
  pruefe('B', 'B45', 'Wohn- und Geschäftshaus: Stellplätze bleiben beim Wohnen-Satz (getrennt 2 %/4 %)', /Wohnen 2 %, Gewerbe 4 %/.test(((w.ertragswert_kern.staffel || []).find((s) => /^Mietausfallwagnis/.test(s.pos)) || {}).pos || ''));
});
fallB('B46', () => {
  const r = ccFall('demo', gewObjekt()), k = r && r.ertragswert_kern;
  wert('B', 'B46', 'Instandhaltung 200 × 14,40 + 178 × 14,40 × 30 % (= 4,32) + 2 × 108 (vorher v2789 mit 4,30: 3.861)', zeileK(k, /^Instandhaltung/), Math.round(2880 + 178 * 4.32 + 216), 0);
  pruefe('B', 'B46', 'Rechenweg „178 m² × 14,4 € × 30 %"', /178 m² × 14,4 € × 30 %/.test(((k.staffel || []).find((s) => /^Instandhaltung/.test(s.pos)) || {}).pos || ''));
  wert('B', 'B46', 'Lager 2022: 12,20 × 30 % = 3,66 (Tabelle Brandenburg: 3,70)', IW.gewerbeInstandhaltungQm('lager', 12.2), 3.66, 0);
  wert('B', 'B46', 'SB-Markt 2026: 14,40 × 50 %', IW.gewerbeInstandhaltungQm('sb_markt', 14.4), 7.2, 0);
  const k22 = ertragswert({ objektart: 'gewerbe', baujahr: 1990, wohnflaeche_qm: 0, anzahl_we: 0, stichtag_jahr: 2022, miete_markt_jahr: 0,
    gewerbe_jahr: 10000, gewerbe_flaechen: { lager_logistik: 100 }, lzs_pct: 5, lzs_stufe: 'A', rnd_jahre: 30, bwk_modus: 'normiert' }, bwEinfach(50000));
  wert('B', 'B46', 'Kern, Stichtag 2022: Instandhaltung 100 m² Lager = 366 €', zeileK(k22, /^Instandhaltung/), 366, 0);
});
let ZW = null;
try { ZW = await lade('lib/zweigwahl.js'); } catch (e) { ZW = null; }
fallB('B47', () => {
  if (!ZW) return pruefe('B', 'B47', 'zweigwahl geladen', false, 'fehlt');
  const w = (zw, misch) => ZW.waehle(zw, { objart: 'mfh', einheiten: 6, mischnutzung: misch }).zweig || null;
  pruefe('B', 'B47', 'Mischnutzung: WGH-Satz vor dem MFH-Satz', w(['mfh', 'wgh'], true) === 'wgh', w(['mfh', 'wgh'], true));
  pruefe('B', 'B47', 'Mischnutzung: ggg („Wohn- und Geschäftshäuser") vor dem MFH-Satz', w(['mfh', 'ggg'], true) === 'ggg', w(['mfh', 'ggg'], true));
  pruefe('B', 'B47', 'ohne Gewerbe: MFH-Satz wie bisher', w(['mfh', 'wgh'], false) === 'mfh', w(['mfh', 'wgh'], false));
  pruefe('B', 'B47', 'Mischnutzung ohne WGH-Satz: Rangfolge des Wohnhauses (mfh_bis6), kein Mischsatz', w(['mfh_bis6', 'mfh'], true) === 'mfh_bis6');
  const r = ccFall('demo', gewDemo({ ist_jahr: 6528 }));
  pruefe('B', 'B47', 'Bericht ohne WGH-Satz: „gewogener Satz wäre nur ein Hilfsweg und ist nicht gerechnet"', (r.notes || []).some((n) => /gewogener Satz wäre nur ein Hilfsweg und ist nicht gerechnet/.test(n)));
  const r2 = ccFall('demo', (a) => { gewDemo({ ist_jahr: 6528 })(a); a[4].lzs_zweig = 'wgh'; });
  pruefe('B', 'B47', 'mit WGH-Satz: „Satz des Gutachterausschusses für Wohn- und Geschäftshäuser (kein gewogener Zins …)"', (r2.notes || []).some((n) => /Satz des Gutachterausschusses für Wohn- und Geschäftshäuser \(kein gewogener Zins/.test(n)));
  const quellen = ['services/CrossCheckService.js', 'services/ErtragswertService.js', 'services/WertParameterService.js', 'lib/zweigwahl.js']
    .map((f) => fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')).join('\n');
  pruefe('B', 'B47', 'kein Bezeichner für einen gewogenen Liegenschaftszins im Code (kommentarfreier Text)', !/\b\w*(gewogen|gewichtet)\w*(zins|lzs)\w*\s*[=(]/i.test(quellen) && !/\b\w*(zins|lzs)\w*(gewogen|gewichtet)\w*\s*[=(]/i.test(quellen));
});
fallB('B48', () => {
  const r = ccFall('demo', gewDemo({ ist_jahr: 6528 })), rO = ccFall('demo', (a) => { gewDemo({ ist_jahr: 6528 })(a);
    Object.assign(a[0].gewerbe, { flaechen: {}, ohne_nutzung_qm: 68, ohne_nutzung_nr: ['Laden'] }); });
  const e = rO && rO.ertragswert;
  pruefe('B', 'B48', 'Wohn- und Geschäftshaus, Laden ohne Nutzungsart: kein Ertragswert, Grund, Nachfrage je Einheit (vorher v2789: 645.000 ohne Instandhaltung Laden)',
    !!e && e.available === false && e.grund === 'gewerbe_ohne_nutzungsart' && e.nachfrage && e.nachfrage.einheiten.join() === 'Laden'
    && /fehlt die Nutzungsart/.test(e.hinweis) && /Büro\/Praxis\/Laden, SB-Markt oder Lager\/Logistik/.test(e.hinweis), e ? e.grund : '');
  pruefe('B', 'B48', 'mit Nutzungsart rechnet derselbe Fall', !!r && r.ertragswert.available === true);
  const g = ccFall('demo', (a) => { gewObjekt({ flaechen: { buero_praxis_laden: 200 }, ohne_nutzung_qm: 178, ohne_nutzung_nr: ['Lager'] }, null)(a); }), gE = g && g.ertragswert;
  pruefe('B', 'B48', 'Gewerbeobjekt ohne Gewerbeart, Einheit ohne Nutzungsart: kein Ertragswert mit Nachfrage', !!gE && gE.available === false && gE.grund === 'gewerbe_ohne_nutzungsart' && !!gE.nachfrage, gE ? gE.grund : '');
  const gB = ccFall('demo', gewObjekt({ flaechen: { buero_praxis_laden: 200 }, ohne_nutzung_qm: 178 }, 'buero'));
  pruefe('B', 'B48', 'Gewerbeobjekt mit Gewerbeart Büro: Einheit ohne Angabe trägt die Art des Objekts (rechnet, Hinweis)', !!gB && gB.ertragswert.available === true
    && (gB.notes || []).some((n) => /mit der Gewerbeart des Objekts angesetzt/.test(n)));
  const k = ertragswert({ objektart: 'mfh', baujahr: 1990, wohnflaeche_qm: 300, anzahl_we: 4, stichtag_jahr: 2026, miete_markt_jahr: 24000,
    gewerbe_jahr: 6000, lzs_pct: 3, lzs_stufe: 'A', rnd_jahre: 40, bwk_modus: 'normiert' }, bwEinfach(100000));
  pruefe('B', 'B48', 'Kern: Gewerbe-Rohertrag ohne Nutzungsart -> kein Wert, grund gewerbe_ohne_nutzungsart', k.vollstaendig === false && k.wert == null && k.grund === 'gewerbe_ohne_nutzungsart');
  pruefe('B', 'B48', 'Nachfrage nennt den Ort im Formular (Reiter Objekt → Einheiten erfassen → Details → Gewerbe → Nutzungsart)',
    !!e && /Reiter Objekt/.test(e.hinweis) && /Einheiten erfassen/.test(e.hinweis) && /„Nutzungsart“/.test(e.hinweis), e ? e.hinweis : '');
});

/* ══ v2800 · WOHNUNGEN IM WOHN- UND GESCHAEFTSHAUS JE MIETVERHAELTNIS (B49-B51) ═════
   Bis v2799 schloss der Kern jedes Objekt mit Gewerbe von der Pruefung je Wohnung aus:
   im WGH ging die Ist-Miete der Wohnungen gar nicht ein (Rohertrag Wohnen = Anker 7,70 ×
   310 m² × 12 = 28.644), eine Mietabweichung wurde nie boG - nur die Gewerbeeinheiten.
   Demo-MFH als WGH: fünf Wohnungen (310 m²) + Laden (68 m², Markt 6.528 €/Jahr).
   B49 Wohnung WE 1 über dem Band (11,03 €/m², befristet bis 21.10.2029) + Laden im Band.
   B50 beide außerhalb: WE 1 ohne Laufzeit (Szenario), Laden befristet (angesetzt).
   B51 Mapper: gewerbe.wohnungen je Wohnung, einheiten_miete bleibt null; Doppelansatz. */
const wghWo = (we1) => [Object.assign({ nr: 'WE 1', wfl: 68, ist_monat: 750, leer: false }, we1 || {}),
  { nr: 'WE 2', wfl: 58, ist_monat: 455, leer: false }, { nr: 'WE 3', wfl: 68, ist_monat: 480, leer: false },
  { nr: 'WE 4', wfl: 58, ist_monat: 470, leer: false }, { nr: 'WE 6', wfl: 58, ist_monat: 440, leer: false }];
const wghDemo = (ge, we1) => (a) => { gewDemo(ge)(a); a[0].einheiten_miete = null; a[0].leerstand = null; a[0].gewerbe.wohnungen = wghWo(we1); };
const mbZeile = (k) => ((k && k.staffel) || []).find((s) => /Merkmal: Mietabweichung/.test(s.pos)) || null;
fallB('B49', () => {
  const vor = ccFall('demo', gewDemo({ ist_jahr: 6000 }));   /* der Stand bis v2799: ohne Wohnungsliste */
  wert('B', 'B49', 'ohne Wohnungsliste wie bisher: Rohertrag Wohnen = Anker 7,70 × 310 × 12', zeileK(vor.ertragswert_kern, /^Rohertrag Wohnen/), 28644, 0);
  const r = ccFall('demo', wghDemo({ ist_jahr: 6000 }, { mv_befristet_bis: '2029-10-21' })), e = r && r.ertragswert, b = e && e.miete_bog;
  pruefe('B', 'B49', 'Anker 7,70 (Ø Miete des Satzes), Band 6,16–9,24, je Wohnung geprüft (5 vermietet, WE 1 über dem Band)',
    !!r && r.miete_band && r.miete_band.anker_qm === 7.7 && r.miete_band.oben_qm === 9.24 && r.miete_band.je_wohnung
    && r.miete_band.je_wohnung.n_vermietet === 5 && r.miete_band.je_wohnung.angepasst.length === 1
    && r.miete_band.je_wohnung.angepasst[0].nr === 'WE 1' && r.miete_band.je_wohnung.angepasst[0].herkunft === 'ueber_band',
    r && r.miete_band ? JSON.stringify(r.miete_band.je_wohnung) : '');
  wert('B', 'B49', 'Rohertrag Wohnen = WE 1 mit Anker (7,70 × 68 × 12 = 6.283) + Ist der übrigen (1.845 × 12 = 22.140)', zeileK(r.ertragswert_kern, /^Rohertrag Wohnen/), 6283 + 22140, 0);
  wert('B', 'B49', 'Laden im Band (−8,1 %): Rohertrag Gewerbe = Ist 6.000', zeileK(r.ertragswert_kern, /^Rohertrag Gewerbe/), 6000, 0);
  const z = b && b.zeilen;
  pruefe('B', 'B49', 'genau ein Posten: WE 1 Overrent +2.717 €/Jahr, Befristung 3 J., angesetzt; Laden kein Posten',
    !!z && z.length === 1 && z[0].nr === 'WE 1' && z[0].nutzung === 'wohnen' && z[0].art === 'overrent' && z[0].differenz_jahr === 9000 - 6283
    && z[0].jahre === 3 && z[0].jahre_quelle === 'befristung' && z[0].angesetzt === true, JSON.stringify(z));
  wert('B', 'B49', 'boG = 2.717 × Barwertfaktor (Zins des Kerns, 3 J.)', z && z[0] ? z[0].barwert_eur : null, barwertAbweichung(2717, e.liegenschaftszins_pct, 3), 0);
  const kz = mbZeile(r.ertragswert_kern);
  pruefe('B', 'B49', 'eine boG-Zeile „Mietabweichung Wohnungen", nicht vorläufig', !!kz && /Mietabweichung Wohnungen$/.test(kz.pos) && kz.wert === z[0].barwert_eur
    && /^Reinertragsdifferenz je Jahr/.test(kz.detail) && /WE 1: \+2\.717/.test(kz.detail) && e.vorlaeufig_vor_bog === false, kz ? kz.pos + ' · ' + kz.detail : '');
});
fallB('B50', () => {
  const r = ccFall('demo', wghDemo({ ist_jahr: 8400, mv_befristet_bis: '2031-10-21' })), e = r && r.ertragswert, b = e && e.miete_bog;
  const z = (b && b.zeilen) || [], zW = z.find((x) => x.nr === 'WE 1'), zG = z.find((x) => x.nr === 'Laden');
  pruefe('B', 'B50', 'zwei Posten, je Einheit einmal: WE 1 (wohnen, Overrent ohne Laufzeit, offen) + Laden (gewerbe, befristet 5 J., angesetzt)',
    z.length === 2 && !!zW && !!zG && zW.nutzung === 'wohnen' && zW.angesetzt === false && zW.differenz_jahr === 2717
    && zG.nutzung === 'gewerbe' && zG.angesetzt === true && zG.jahre === 5 && zG.differenz_jahr === 8400 - 6528, JSON.stringify(z));
  wert('B', 'B50', 'angesetzt nur der Laden: 1.872 × Barwertfaktor 5 J.', b ? b.angesetzt_eur : null, barwertAbweichung(1872, e.liegenschaftszins_pct, 5), 0);
  pruefe('B', 'B50', 'WE 1 nur Szenarien 3/5/10 J., Ertragswert vorläufig, Wortlaut „je Wohnung bzw. Gewerbeeinheit"',
    !!b && b.n_offen === 1 && b.offen_differenz_jahr === 2717 && b.szenarien && b.szenarien.length === 3 && e.vorlaeufig_vor_bog === true
    && b.gemischt === true && (r.notes || []).some((n) => /je Wohnung bzw\. Gewerbeeinheit/.test(n)));
  wert('B', 'B50', 'Szenario 10 J. = 2.717 × Barwertfaktor 10 J.', b && b.szenarien ? b.szenarien[2].barwert_eur : null, barwertAbweichung(2717, e.liegenschaftszins_pct, 10), 0);
  wert('B', 'B50', 'Rohertrag Gewerbe = Markt 6.528 (Laden außerhalb), Wohnen 28.423', (zeileK(r.ertragswert_kern, /^Rohertrag Gewerbe/) || 0) * 100000
    + (zeileK(r.ertragswert_kern, /^Rohertrag Wohnen/) || 0), 6528 * 100000 + 28423, 0);
  const kz = mbZeile(r.ertragswert_kern);
  pruefe('B', 'B50', 'boG-Zeile „Mietabweichung Wohnungen und Gewerbe" nennt nur den angesetzten Laden', !!kz && /Wohnungen und Gewerbe$/.test(kz.pos)
    && /Laden: \+1\.872/.test(kz.detail) && !/WE 1/.test(kz.detail), kz ? kz.detail : '');
  const d = ccFall('demo', (a) => { wghDemo({ ist_jahr: 8400, mv_befristet_bis: '2031-10-21' })(a); a[4].bog_eur = -10000; a[4].bog_grund = 'Mietabweichung laut Gutachten'; });
  pruefe('B', 'B50', 'eigener boG mit Mietbezug: keine zusätzliche Mietabweichung (Prompt-Regel 5)', !!d && !mbZeile(d.ertragswert_kern)
    && d.ertragswert.bog_doppelt_vermieden === true, d ? JSON.stringify((d.ertragswert_kern.staffel || []).filter((s) => /Merkmal/.test(s.pos)).map((s) => s.pos)) : '');
});
fallB('B51', () => {
  const ri = DPM.reportInput({ data: { objart: 'MFH', wfl: 378, _mfh_einheiten: [
    { nr: 'WE 1', art: 'wohnen', wfl: 160, ist: 1300, mv_befristet_bis: '2029-10-21' },
    { nr: 'WE 2', art: 'wohnen', wfl: 150, status: 'leer' },
    { nr: 'Laden', art: 'gewerbe', nutzung_gew: 'buero_praxis_laden', wfl: 68, ist: 700, markt_qm: 8 }] } });
  const w = ri && ri.gewerbe && ri.gewerbe.wohnungen;
  pruefe('B', 'B51', 'Mapper: gewerbe.wohnungen nur die Wohnungen, mit Vertragslaufzeit und Leerstand; einheiten_miete bleibt null',
    !!w && w.length === 2 && w[0].nr === 'WE 1' && w[0].ist_monat === 1300 && w[0].mv_befristet_bis === '2029-10-21' && w[1].leer === true
    && ri.einheiten_miete === null, JSON.stringify(w));
  const m = DPM.reportInput({ data: { objart: 'MFH', wfl: 310, _mfh_einheiten: wghWo().map((x) => ({ nr: x.nr, art: 'wohnen', wfl: x.wfl, ist: x.ist_monat })) } });
  pruefe('B', 'B51', 'reines MFH unverändert: einheiten_miete je Wohnung, kein gewerbe', !!m && Array.isArray(m.einheiten_miete) && m.einheiten_miete.length === 5 && m.gewerbe === null);
});

/* ══ v2820 · ABNAHME v2800 AN DER GANZEN KETTE (B52) ═════════════════════
   B48 setzt ohne_nutzung_qm/-nr von Hand. Hier kommt die Einheitenliste so,
   wie das Formular sie schickt (dealpilot-mb.js), durch den ECHTEN Mapper in
   den ECHTEN Kern. Vorher (v2800): das Formular schickte weder nr noch lage,
   der Mapper nannte die Einheit „GE 1" - ein Name, den es im Formular nicht gibt. */
fallB('B52', () => {
  const liste = (laden) => ({ data: { objart: 'MFH', wfl: 378, _mfh_einheiten: wghWo().map((x) => ({ nr: x.nr, art: 'wohnen', wfl: x.wfl, ist: x.ist_monat }))
    .concat([Object.assign({ art: 'gewerbe', wfl: 68, ist: 544, markt_qm: 8 }, laden)]) } });
  const ri = DPM.reportInput(liste({ nr: 'Laden' })), g = ri && ri.gewerbe;
  pruefe('B', 'B52', 'Mapper: Laden ohne Nutzungsart -> ohne_nutzung_qm 68, Name wie im Formular', !!g && g.ohne_nutzung_qm === 68
    && g.ohne_nutzung_nr.join() === 'Laden', JSON.stringify(g && g.ohne_nutzung_nr));
  const r = ccFall('demo', (a) => { a[0].gewerbe = g; }), e = r && r.ertragswert;
  pruefe('B', 'B52', 'Kette Mapper -> Kern: kein Ertragswert, Nachfrage Feld nutzung_gew, Einheit Laden, Ort im Formular',
    !!e && e.available === false && e.grund === 'gewerbe_ohne_nutzungsart' && e.nachfrage && e.nachfrage.feld === 'nutzung_gew'
    && e.nachfrage.einheiten.join() === 'Laden' && /Einheiten erfassen/.test(e.hinweis), e ? e.grund + ' ' + JSON.stringify(e.nachfrage) : 'kein Ergebnis');
  const ohne = DPM.reportInput(liste({})), go = ohne && ohne.gewerbe;
  pruefe('B', 'B52', 'ohne Nummer: Rückfall = Zeilennummer der Liste (Nr. 6), nicht „GE 1"', !!go && go.ohne_nutzung_nr.join() === 'Nr. 6', JSON.stringify(go && go.ohne_nutzung_nr));
  const mit = DPM.reportInput(liste({ nr: 'Laden', nutzung_gew: 'buero_praxis_laden' }));
  const rm = ccFall('demo', (a) => { a[0].gewerbe = mit.gewerbe; });
  pruefe('B', 'B52', 'mit Nutzungsart rechnet dieselbe Kette', !!rm && rm.ertragswert.available === true, rm && rm.ertragswert.grund);
});

/* ══ v2824 · GEWERBE-/INDUSTRIEGEBAEUDE (GEW) MIT EINHEITEN (B53) ══════════
   Marcel 22.10.2026: GEW bekommt „Einheiten erfassen" wie das Geschaeftshaus.
   Kette Formular-Liste -> echter Mapper -> echter Kern, Objektart GEW (Gewerbeart
   des Objekts: gew). v2825 (Marcel 22.10.2026): eine Einheit ohne eigene
   Nutzungsart wird im GEW NACHGEFRAGT wie im WGH - vorher (v2824) trug sie die
   Art des Objekts (Halle/Lager, 30 %) und der Ertragswert rechnete mit Hinweis. */
fallB('B53', () => {
  const ein = (zwei) => [{ nr: 'Halle', art: 'gewerbe', nutzung_gew: 'lager_logistik', wfl: 300, ist: 1500, markt_qm: 5 },
    Object.assign({ nr: 'Büro', art: 'gewerbe', wfl: 78, ist: 700, markt_qm: 9 }, zwei || {})];
  const ri = DPM.reportInput({ data: { objart: 'GEW', wfl: 378, _mfh_einheiten: ein() } }), g = ri && ri.gewerbe;
  pruefe('B', 'B53', 'Mapper: GEW -> gewerbe, Gewerbeart gew, Einheiten getrennt, Büro ohne Nutzungsart', !!g && ri.property_type === 'gewerbe'
    && ri.gewerbe_art === 'gew' && g.n_gewerbe === 2 && g.wfl_gewerbe === 378 && g.flaechen.lager_logistik === 300 && g.ohne_nutzung_nr.join() === 'Büro',
    JSON.stringify({ pt: ri && ri.property_type, art: ri && ri.gewerbe_art, fl: g && g.flaechen, ohne: g && g.ohne_nutzung_nr }));
  const lauf = (r0) => ccFall('demo', (a) => { a[0].property_type = r0.property_type; a[0].gewerbe_art = r0.gewerbe_art; a[0].gewerbe = r0.gewerbe;
    a[0].garages = 0; a[0].outdoor_parking = 0;
    Object.assign(a[4], { lzs_pct: 5, lzs_zweig: 'gewerbe', lzs_aus_register: true, lzs_stufe: 'A', lzs_modellansaetze: null }); });
  const r = lauf(ri), e = r && r.ertragswert;
  pruefe('B', 'B53', 'GEW, eine Einheit ohne Nutzungsart → kein Ertragswert, Nachfrage nutzung_gew für „Büro", Ort im Formular (vorher v2824: rechnete mit Halle/Lager 30 %)',
    !!e && e.available === false && e.grund === 'gewerbe_ohne_nutzungsart' && e.gewerbe === true && e.nachfrage && e.nachfrage.feld === 'nutzung_gew'
    && e.nachfrage.einheiten.join() === 'Büro' && /Einheiten erfassen/.test(e.hinweis) && /„Nutzungsart“/.test(e.hinweis), e ? (e.grund || '') + ' ' + JSON.stringify(e.nachfrage) : 'kein Ergebnis');
  pruefe('B', 'B53', 'kein Übernahme-Hinweis „mit der Gewerbeart des Objekts angesetzt"', !!r && !(r.notes || []).some((n) => /mit der Gewerbeart des Objekts angesetzt/.test(n)));
  const riN = DPM.reportInput({ data: { objart: 'GEW', wfl: 378, _mfh_einheiten: ein({ nutzung_gew: 'buero_praxis_laden' }) } });
  const rN = lauf(riN), eN = rN && rN.ertragswert;
  pruefe('B', 'B53', 'GEW mit Nutzungsart je Einheit: Gewerbe-Ertragswert rechnet', !!eN && eN.available === true && eN.gewerbe === true, eN && (eN.grund || ''));
  pruefe('B', 'B53', 'Rohertrag: beide Ist-Mieten im Band ±20 % um die Marktmiete (Halle 1.500 = 300 × 5, Büro 700 zu 702) → Ist (1.500 + 700) × 12', !!eN && eN.rohertrag_pa_eur === (1500 + 700) * 12, eN && eN.rohertrag_pa_eur);
  const gB = ccFall('demo', gewObjekt({ flaechen: { buero_praxis_laden: 200 }, ohne_nutzung_qm: 178, ohne_nutzung_nr: ['Lager'] }, 'buero'));
  pruefe('B', 'B53', 'Büroobjekt (Gewerbeart buero) unverändert: Einheit ohne Angabe trägt die Art des Objekts (v2790)', !!gB && gB.ertragswert.available === true);
  const riO = DPM.reportInput({ data: { objart: 'Gewerbe', wfl: 378, _mfh_einheiten: ein() } }), rO = lauf(riO), eO = rO && rO.ertragswert;
  pruefe('B', 'B53', 'ohne erkennbare Gewerbeart: kein Ertragswert, Nachfrage nutzung_gew für „Büro"', !!eO && eO.available === false
    && eO.grund === 'gewerbe_ohne_nutzungsart' && eO.nachfrage && eO.nachfrage.feld === 'nutzung_gew' && eO.nachfrage.einheiten.join() === 'Büro',
    eO ? eO.grund + ' art=' + (riO && riO.gewerbe_art) : '');
});

/* ══ v2854 · SANIERUNGSSTAU IN DEN STUFEN NICHT DOPPELT (B54) ═════════════
   Parkstr. 9: Sanierungskosten 137.000 € stehen im Bestand als boG (Mapper bomAus),
   die Zielbild-Massnahmen (136.000 €) sind dieselben Arbeiten und werden im Wertzuwachs
   als Kosten abgezogen. Entscheidung 22.10.2026: in jeder Stufe gilt der Stau in Hoehe
   ihrer Kosten als behoben, boG = min(0, Stau + Kosten) - nur fuer einen boG aus den
   Sanierungskosten. Gegentest: kosten 0 = alter Weg (voller Stau in der Stufe). */
let PSM = null, psGrund = '';
try { PSM = await lade('services/PotenzialService.js'); } catch (e) { psGrund = e.message.slice(0, 80); }
fallB('B54', () => {
  if (!PSM || typeof PSM._eineStufe !== 'function') return pruefe('B', 'B54', 'PotenzialService geladen', false, psGrund || '_eineStufe fehlt');
  const GRUND = 'Sanierungs-/Instandsetzungskosten laut Objekt (brutto) — Kostenansatz, kein sachverständig ermittelter Wertabschlag';
  const lauf = (quelle, grund) => ccFall('demo', (a) => { a[0].bom_eur = -137000; a[0].bom_quelle = quelle; a[4].bog_eur = -137000; a[4].bog_grund = grund; });
  const r = lauf('sanierungskosten', GRUND), basis = r && r._ertragswertEingabe;
  pruefe('B', 'B54', 'Kette: boG aus den Sanierungskosten trägt bog_quelle', !!basis && basis.ein.bog_quelle === 'sanierungskosten' && basis.ein.bog_eur === -137000,
    basis ? basis.ein.bog_quelle + ' ' + basis.ein.bog_eur : 'keine Ertragswert-Eingabe');
  if (!basis) return;
  const kB = ertragswert(Object.assign({}, basis.ein), basis.bodenwert), B = kB.wert_ungerundet, miete = basis.ein.miete_markt_jahr;
  const zZ = PSM._eineStufe(basis, {}, kB, miete, 0, 136000), zM = PSM._eineStufe(basis, {}, kB, miete, 0, 0);
  wert('B', 'B54', 'Zielbild, Kosten 136.000 → Rest-boG −1.000', zZ && zZ.sanierungsstau ? zZ.sanierungsstau.rest_eur : null, -1000, 0);
  wert('B', 'B54', 'Zielbild bei gleicher Miete: Ertragswert = Bestand + 136.000 (vorher = Bestand, Stau doppelt)', zZ ? zZ.wert_ungerundet - B : null, 136000, 1);
  pruefe('B', 'B54', 'Rechenweg-Zeile „Sanierungsstau durch die Maßnahmen dieser Stufe behoben: 136.000 €, Rest 1.000 €"',
    !!zZ && /behoben: 136\.000 €, Rest 1\.000 €/.test(zZ.sanierungsstau.text), zZ && zZ.sanierungsstau && zZ.sanierungsstau.text);
  wert('B', 'B54', 'Stufe ohne Kosten → voller Stau −137.000', zM && zM.sanierungsstau ? zM.sanierungsstau.rest_eur : null, -137000, 0);
  wert('B', 'B54', 'Stufe ohne Kosten: Ertragswert = Bestand', zM ? zM.wert_ungerundet - B : null, 0, 1);
  const zG = PSM._eineStufe(basis, {}, kB, miete, 0, 200000);
  wert('B', 'B54', 'Kosten über dem Stau: boG nie positiv (Rest 0, Ertragswert = Bestand + 137.000)', zG ? zG.wert_ungerundet - B : null, 137000, 1);
  const rE = lauf('eigene_angabe', 'Wegerecht zugunsten des Nachbarn'), bE = rE && rE._ertragswertEingabe;
  const kE = bE ? ertragswert(Object.assign({}, bE.ein), bE.bodenwert) : null, zE = bE ? PSM._eineStufe(bE, {}, kE, bE.ein.miete_markt_jahr, 0, 136000) : null;
  pruefe('B', 'B54', 'eigene bOM-Angabe (Wegerecht) bleibt in jeder Stufe voll', !!zE && !zE.sanierungsstau && zE.wert_ungerundet === kE.wert_ungerundet && bE.ein.bog_quelle === null,
    zE ? 'quelle ' + bE.ein.bog_quelle + ', Δ ' + (zE.wert_ungerundet - kE.wert_ungerundet) : 'kein Lauf');
});

/* v3150 · B61 · N114 · die Stufe Mieterhoehung als Wert zum Stichtag (Marcel 03.11.2026), am Beispiel der
   Vorgabe: Bestand 6,50 €/m², ortsuebliche Vergleichsmiete 8,00, Neuvermietung 10,00, 60 m², Kappung 15 %.
   Die Stufe endet bei 8,00 (nie 10,00), die erste Anhebung ohne Historie erst nach 36 Monaten (vorsichtige
   Annahme, Sensitivitaet ab Monat 3), die Mindermiete bis dahin als abgezinster Barwert; ist nur die
   Marktmiete eingetragen, gilt der Anker der Wertermittlung. */
fallB('B61', () => {
  if (!PSM || typeof PSM._stufe558 !== 'function') return pruefe('B', 'B61', 'PotenzialService._stufe558 geladen', false, psGrund || '_stufe558 fehlt');
  const band = { unten_qm: 6.4, oben_qm: 9.6, anker_qm: 8.0 };
  const zeile = () => ({ wfl: 60, ist: 4680, ist_qm: 6.5, qm: 6.5, herkunft: 'ist_im_band', roh: 4680, basis: 4680, band, markt: 8.0 });
  const basis = { ein: { lzs_pct: 2.5 }, stichtag: '2026-10-21', kappung: { pct: 15, text: 'Kappungsgrenze 15 % in 3 Jahren' } };
  const kB = { lzs: { pct: 2.5 }, nutzungsdauer: { rnd: 40 } };
  const w = (x) => [Object.assign({ nr: '1', art: 'wohnen', wfl: 60, vgl_jahr: 5760, vgl_herkunft: 'Mietspiegel', soll558_jahr: 5382 }, x || {})];
  const a = PSM._stufe558(basis, {}, { zeilen: [zeile()] }, w(), kB);
  const z = a && a.zeilen[0];
  wert('B', 'B61', 'Zielmiete der Stufe = Vergleichsmiete 8,00 €/m² (480 €/Monat), nicht die Neuvermietung', z ? z.ziel_monat : null, 480, 0);
  wert('B', 'B61', 'Rohertrag der Wohnung in der Stufe 5.760 €/Jahr', a ? a.mieten[0] : null, 5760, 0);
  pruefe('B', 'B61', 'ohne Historie: erste Anhebung 36 Monate nach Stichtag (10/2029), als vorsichtige Annahme', !!z && z.vorsichtig36 && z.erste_anhebung === '2029-10'
    && z.schritte[0].miete_monat === 448.5 && z.schritte[1].miete_monat === 480, z ? JSON.stringify(z.schritte) + ' ' + z.erste_anhebung : '–');
  pruefe('B', 'B61', 'Mindermiete als boG abgezinst (negativ), Sensitivität mit früherem Termin kleiner', !!a && a.bog.wert < 0 && z.sensitiv && z.sensitiv.barwert_eur > z.mindermiete_barwert_eur
    && a.sensitiv_eur > 0, a ? a.bog.wert + ' / Sensitivität ' + a.sensitiv_eur : '–');
  pruefe('B', 'B61', 'Satz nennt Stichtag, RND wie im Bestand, Zielbild für Modernisierung, keine Neuvermietung', !!a && /Restnutzungsdauer 40 J. wie im Bestand/.test(a.satz)
    && /zählen erst im Zielbild/.test(a.satz) && /Neuvermietungsmiete ist nicht Teil/.test(a.satz), a && a.satz);
  const b = PSM._stufe558(basis, {}, { zeilen: [zeile()] }, w({ vgl_jahr: 7200, vgl_herkunft: 'Marktmiete (Tab Miete)', vgl_marktmiete: true }), kB);
  pruefe('B', 'B61', 'nur Marktmiete 10,00 eingetragen: Ziel = Anker 8,00 der Wertermittlung, mit Begründung', !!b && b.zeilen[0].ziel_monat === 480 && /kann über der ortsüblichen Vergleichsmiete liegen/.test(b.zeilen[0].ziel_herkunft),
    b && b.zeilen[0].ziel_herkunft);
  const c = PSM._stufe558(basis, {}, { zeilen: [zeile()] }, w({ letzte: '2025-03', letzte_betrag: 20 }), kB);
  pruefe('B', 'B61', 'belegte Historie (letzte Erhöhung 03/2025, 20 €): erste Anhebung 01/2027, keine Annahme, kleinerer Abzug', !!c && c.zeilen[0].erste_anhebung === '2027-01' && !c.zeilen[0].vorsichtig36
    && c.bog.wert > a.bog.wert, c ? c.zeilen[0].erste_anhebung + ' ' + c.bog.wert : '–');
  const d = PSM._stufe558(basis, {}, { zeilen: [zeile()] }, w({ mv_art: 'staffel' }), kB);
  pruefe('B', 'B61', 'Staffelmiete: keine Erhöhung nach § 558, Miete wie Bestand', !!d && d.mieten[0] === 4680 && /557a/.test(d.zeilen[0].grund || ''), d && d.zeilen[0].grund);
});

/* v3152 · B62 · N117 · Stufe Neuvermietung auf der Stufe Mieterhoehung: Beispiel der Vorgabe (6,50 / 8,00 /
   10,00 €/m², 60 m²). Mehrmiete 1.440 €/Jahr erst bei Mieterwechsel (8 % p. a.), Leerstand aus dem Feld,
   eine Monatsmiete Kosten je Wechsel. Der Barwert liegt deutlich unter der vollen Kapitalisierung. */
fallB('B62', () => {
  if (!PSM || typeof PSM._stufeNeuvermietung !== 'function') return pruefe('B', 'B62', 'PotenzialService._stufeNeuvermietung geladen', false, psGrund || 'fehlt');
  const band = { unten_qm: 6.4, oben_qm: 9.6, anker_qm: 8.0 };
  const zeile = () => ({ wfl: 60, ist: 4680, ist_qm: 6.5, qm: 6.5, herkunft: 'ist_im_band', roh: 4680, basis: 4680, band, markt: 8.0 });
  const basis = { ein: { lzs_pct: 2.5 }, stichtag: '2026-10-21', kappung: { pct: 15, text: 'Kappungsgrenze 15 % in 3 Jahren' } };
  const kB = { lzs: { pct: 2.5 }, nutzungsdauer: { rnd: 40 } };
  const wl = [{ nr: '1', art: 'wohnen', wfl: 60, vgl_jahr: 5760, vgl_herkunft: 'Mietspiegel', soll558_jahr: 5382, neu_jahr: 7200, neu_qm: 10, neu_herkunft: 'Marktmiete (Tab Miete)' }];
  const bb = { zeilen: [zeile()] };
  const S = PSM._stufe558(basis, {}, bb, wl, kB);
  const n0 = PSM._stufeNeuvermietung(S, bb, wl, kB, null, 500000), n2 = PSM._stufeNeuvermietung(S, bb, wl, kB, 2, 500000);
  const z = n2 && n2.zeilen[0];
  wert('B', 'B62', 'Mehrmiete über der Zielmiete der Mieterhöhung 1.440 €/Jahr', z ? z.mehrmiete_jahr : null, 1440, 0);
  const voll = 1440 * (1 - Math.pow(1.025, -40)) / 0.025;
  pruefe('B', 'B62', 'Barwert positiv und deutlich unter der vollen Kapitalisierung (nicht alle Wohnungen frei)', !!n2 && n2.barwert_eur > 0 && n2.barwert_eur < voll * 0.75,
    n2 ? n2.barwert_eur + ' € gegen voll ' + Math.round(voll) + ' €' : '–');
  pruefe('B', 'B62', 'Leerstand 2 % senkt den Barwert, Wert = Mieterhöhung + Barwert', !!n0 && !!n2 && n2.barwert_eur < n0.barwert_eur && n2.wert === Math.round(500000 + n2.barwert_eur),
    n0 && n2 ? n0.barwert_eur + ' → ' + n2.barwert_eur + ', Wert ' + n2.wert : '–');
  pruefe('B', 'B62', 'Annahmen benannt (8 %, Leerstand aus dem Feld, 1 Monatsmiete, keine amtlichen Werte)', !!n2 && /8 % der Mieter/.test(n2.annahmen) && /Leerstand 2 % laut Feld/.test(n2.annahmen) && /keine amtlichen Werte/.test(n2.annahmen), n2 && n2.annahmen);
  const nG = PSM._stufeNeuvermietung(S, bb, [Object.assign({}, wl[0], { neu_jahr: 5700 })], kB, 2, 500000);
  pruefe('B', 'B62', 'Neuvermietungsmiete nicht über der Zielmiete: kein Potenzial', !!nG && nG.verfuegbar === false, nG && nG.satz);
});

/* v3005 · B55 Regionalfaktor aus dem Sachwertmodell (Hamburg 1,75, § 36 Abs. 3) · B56 Baupreisindex
   zum Wertermittlungsstichtag (§ 36 Abs. 2) · B57 GND Wohnhaus mit Mischnutzung 80 (Anlage 1) */
(() => {
  const ref = { property_type: 'efh', property_subtype: 'efh', living_area: 140, build_year: 1990, plot_area: 600,
    ags: '02000000', standardstufe: 3, nhk_typ: '1.21', bgf: 225, gemeinde: 'Hamburg' };
  const par = (x) => Object.assign({ ags: '02000000', brw_sqm: 800, standardstufe: 3, bgf_direkt: 225 }, x || {});
  const lv = { available: true, value_sqm: 800 };
  const s0 = (compute(ref, lv, null, null, par()) || {}).sachwert || {};
  wert('B', 'B55', 'Hamburg: Regionalfaktor aus dem Modell', s0.regionalfaktor ?? null, 1.75, 0);
  pruefe('B', 'B55', 'Hamburg: Quelle modell_gutachterausschuss, Staffelzeile × Regionalfaktor 1,75',
    s0.regionalfaktor_quelle === 'modell_gutachterausschuss' && (s0.staffel || []).some((z) => /Regionalfaktor/.test(z.pos) && z.faktor === 1.75),
    s0.regionalfaktor_quelle);
  const s1 = (compute(ref, lv, null, null, par({ regionalfaktor: 1.2 })) || {}).sachwert || {};
  pruefe('B', 'B55', 'eigene Angabe 1,2 gilt, mit Hinweis auf § 10', s1.regionalfaktor === 1.2 && /§ 10/.test(String(s1.regionalfaktor_hinweis)), s1.regionalfaktor_hinweis);
  const s2 = (compute(ref, lv, null, null, par({ wertermittlungsstichtag: '2025-06-15' })) || {}).sachwert || {};
  /* v3010 · gewollt geaendert: am 15.06.2025 war der Mai-Wert noch nicht veroeffentlicht (Rhythmus: Juli) -> Februar 2025 */
  wert('B', 'B56', 'Baupreisindex zum Stichtag 15.06.2025 (veröffentlicht: Februar 2025, 132,6 / 70,8)', s2.baupreisindex ? s2.baupreisindex.wert : null, 1.87, 0);
  const s3 = (compute(ref, lv, null, null, par({ wertermittlungsstichtag: '2099-01-01' })) || {}).sachwert || {};
  pruefe('B', 'B56', 'Stichtag in der Zukunft verworfen, heutiger Index', !!s3.baupreisindex && s3.baupreisindex.stichtag_verworfen === '2099-01-01' && s3.baupreisindex.wert === s0.baupreisindex.wert,
    JSON.stringify(s3.baupreisindex || null).slice(0, 80));
  wert('B', 'B57', 'GND Wohnhaus mit Mischnutzung (Anlage 1)', IW.gnd('wohn_misch'), 80, 0);
})();

/* v3009 · B58 Objektspezifisch angepasster Liegenschaftszins (§ 33): Koeffizienten des Ausschusses
   (GAG Aurich, Bueroflaechen 3,5 % bei RND 30, UK 20/30/40/50 = 1,2/1,0/0,8/0,6, GMB S. 44),
   multiplikativ, nur innerhalb der Tabelle; der angepasste Zins geht in Barwertfaktor und
   Bodenwertverzinsung (§ 34 Abs. 1). */
{
  const LA = await lade('lib/lzs_anpassung.js');
  const satz = { gaa_name: 'GAG Aurich', formel: { form: 'konstante', wert: 3.5, rundung_stellen: 2 },
    korrekturen: [{ bez: 'Umrechnungskoeffizient Restnutzungsdauer', feld: 'restnutzungsdauer', art: 'stufen_1d', einheit: 'faktor',
      stufen: { 20: 1.2, 30: 1, 40: 0.8, 50: 0.6 } }] };
  const a40 = LA.lzsAnpassung({ satz, wert_pct: 3.5, eingabe: { restnutzungsdauer: 40 } });
  wert('B', 'B58', 'RND 40: 3,5 % × 0,8 (Stützstelle, multiplikativ, nicht addiert)', a40 && a40.zins_pct, 2.8, 0);
  const a35 = LA.lzsAnpassung({ satz, wert_pct: 3.5, eingabe: { restnutzungsdauer: 35 } });
  wert('B', 'B58', 'RND 35: zwischen den Stützstellen linear (× 0,9)', a35 && a35.zins_pct, 3.15, 0);
  const a60 = LA.lzsAnpassung({ satz, wert_pct: 3.5, eingabe: { restnutzungsdauer: 60 } });
  pruefe('B', 'B58', 'RND 60 außerhalb der Tabelle: nicht extrapoliert, Zins bleibt 3,5 %, Merkmal offen',
    !!a60 && a60.zins_pct === 3.5 && !a60.angepasst && a60.offen.length === 1 && a60.offen[0].ausserhalb, a60 && a60.text);
  const aOhne = LA.lzsAnpassung({ satz: { formel: { form: 'konstante', wert: 2.5 } }, wert_pct: 2.5, eingabe: {} });
  pruefe('B', 'B58', 'ohne Funktion des Ausschusses: unangepasst, mit Grund', !!aOhne && !aOhne.angepasst && /keine Umrechnungskoeffizienten/.test(aOhne.text), aOhne && aOhne.art);
  /* Kette in den Kern: derselbe Ertragswert mit 2,8 % - einmal als Anpassung, einmal ohne - ist gleich,
     und die Anpassungszeile steht im Rechenweg */
  const basisEin = { objektart: 'mfh', anzahl_we: 4, wohnflaeche_qm: 300, miete_markt_jahr: 27000,
    lzs_pct: 2.8, lzs_stufe: 'A', baujahr: 1985, rnd_jahre: 40, stichtag_jahr: 2026, bwk_modus: 'manuell', bwk_gesamt_jahr: 6000 };
  const kOhne = ertragswert(Object.assign({}, basisEin), { vollstaendig: true, wert: 100000 });
  const kMit = ertragswert(Object.assign({}, basisEin, { lzs_anpassung: a40 }), { vollstaendig: true, wert: 100000 });
  pruefe('B', 'B58', 'angepasster Zins 2,8 % in Barwertfaktor und Bodenwertverzinsung, Zeile „3,5 % → 2,8 % (A, angepasst)"',
    !!kMit && kMit.wert === kOhne.wert && (kMit.staffel || []).some((z) => /3,5 % → objektspezifisch angepasst 2,8 % \(A, angepasst\)/.test(z.pos))
      && (kMit.staffel || []).some((z) => /Bodenwertverzinsung .*× 2,8 %/.test(z.pos)),
    kMit && (kMit.staffel || []).map((z) => z.pos).filter((p) => /Liegenschaftszins|Bodenwertverzinsung|Barwert/.test(p)).join(' | '));
}

/* v3010 · B59 Wertermittlungsstichtag (Marcel 27.10.2026): heute (Pruefer-Uhr 21.10.2026) gegen 01.06.2024
   an einem Testobjekt - Baupreisindex nach VEROEFFENTLICHTEM Stand, Alter/RND im Stichtagsjahr, Jahrgang des
   Registers zum Stichtag, kuenftiger Stichtag verworfen. */
{
  const BPI = await lade('lib/baupreisindex.js'), ST = await lade('lib/stichtag.js'), REG = await lade('lib/ausschuss_register.js');
  const am = (t) => { const x = BPI.baupreisindexAm(new Date(t + 'T12:00:00Z')); return x ? x.wert : null; };
  wert('B', 'B59', 'Baupreisindex 21.10.2026 (August 2026, veröffentlicht 09.10.)', am('2026-10-21'), 2.00, 0);
  wert('B', 'B59', 'Baupreisindex 01.09.2026: August noch nicht veröffentlicht → Mai 2026', am('2026-09-01'), 1.98, 0);
  wert('B', 'B59', 'Baupreisindex 01.06.2024 (Februar 2024: 128,5 / 70,8)', am('2024-06-01'), 1.81, 0);
  pruefe('B', 'B59', 'Stichtag in der Zukunft verworfen, heute', ST.stichtagAus('2099-01-01').eigen === false && ST.stichtagAus('2099-01-01').verworfen === '2099-01-01', JSON.stringify(ST.stichtagAus('2099-01-01').verworfen));
  const ref = { property_type: 'efh', property_subtype: 'efh', living_area: 140, build_year: 1990, plot_area: 600,
    ags: '05711000', standardstufe: 3, nhk_typ: '1.21', bgf: 225, gemeinde: 'Bielefeld',
    /* v3660 · B59 misst den STICHTAG: ausdruecklich 0 Punkte (eigene Angabe), sonst rechnet der Rueckfall (8 Punkte) die Anlage 2 statt linear */
    mod_punkte: 0, mod_punkte_herkunft: 'eigene_angabe' };
  const par = (x) => Object.assign({ ags: '05711000', brw_sqm: 300, standardstufe: 3, bgf_direkt: 225 }, x || {});
  const lv = { available: true, value_sqm: 300 };
  const h = (compute(ref, lv, null, null, par()) || {}).sachwert || {};
  const v = (compute(ref, lv, null, null, par({ wertermittlungsstichtag: '2024-06-01' })) || {}).sachwert || {};
  wert('B', 'B59', 'Sachwert: Index im Rechenweg 01.06.2024', v.baupreisindex ? v.baupreisindex.wert : null, 1.81, 0);
  wert('B', 'B59', 'Restnutzungsdauer +2 Jahre (Alter 34 statt 36, Stichtagsjahr − Baujahr)',
    (v.restnutzungsdauer_jahre != null && h.restnutzungsdauer_jahre != null) ? v.restnutzungsdauer_jahre - h.restnutzungsdauer_jahre : null, 2, 0);
  pruefe('B', 'B59', 'Sachwert 01.06.2024 weicht vom heutigen ab (Index und Alter)', h.value_eur != null && v.value_eur != null && h.value_eur !== v.value_eur,
    'heute ' + h.value_eur + ' · 01.06.2024 ' + v.value_eur);
  const jg = REG.mitRegisterStichtag('2024-06-01', () => REG.findeZweig('liegenschaftszinssatz', '05711000', 'we_v'));
  const jgH = REG.findeZweig('liegenschaftszinssatz', '05711000', 'we_v');
  pruefe('B', 'B59', 'Register-Jahrgang zum Stichtag: Bielefeld ETW 01.06.2024 → Satz 31.12.2023, heute jüngster',
    !!jg && String(jg.stichtag).slice(0, 10) === '2023-12-31' && !!jgH && String(jgH.stichtag) > '2024', (jg && jg.stichtag) + ' / ' + (jgH && jgH.stichtag));
  const m1 = CCS.mietabweichungBog([{ nr: 1, differenz_jahr: 1200, befristet_bis: '2026-06-01' }], 3, 40, new Date('2024-06-01T12:00:00Z'));
  const m2 = CCS.mietabweichungBog([{ nr: 1, differenz_jahr: 1200, befristet_bis: '2026-06-01' }], 3, 40, new Date('2026-06-01T12:00:00Z'));
  pruefe('B', 'B59', 'Mietabweichung: Restlaufzeit ab Stichtag (2 Jahre ab 01.06.2024, 0 ab 01.06.2026)',
    !!m1 && !!m2 && m1.zeilen[0].jahre === 2 && m2.zeilen[0].jahre === 0, JSON.stringify(m1 && m1.zeilen && m1.zeilen[0] && m1.zeilen[0].jahre) + '/' + JSON.stringify(m2 && m2.zeilen && m2.zeilen[0] && m2.zeilen[0].jahre));
}

/* ══ v3242 · B60 ETW OHNE AMTLICHE GRUNDLAGE: VERGLEICHSWERT AUS ANGEBOTSPREISEN FUEHRT ══════════
   Marcel 09.11.2026: bei Eigentumswohnungen fuehrt das Vergleichswertverfahren; ohne Immobilienricht-
   wert, amtlichen oder Register-Vergleichsfaktor der Vergleichswert aus Angebotspreisen MINUS Abschlag,
   indikativ, Stufe M, Belastbarkeit −30, mit dem Weg zum Ausschuss. Amtliche Grundlage geht vor;
   MFH und Wohnungen in Objekten mit hoechstens zwei Einheiten bleiben unveraendert. Gerechnet am
   ECHTEN CrossCheckService mit den Ebene-C-Eingaben (etw = Bielefeld, Teutoburger Str. 60). */
fallB('B60', () => {
  const r = ccFall('etw');
  const vw = (r && r.verfahrenswahl) || {}, c = (r && r.comparison) || {};
  const mv = klon(C.faelle.etw.argumente[3].market_value);
  pruefe('B', 'B60', 'ETW ohne amtliche Grundlage: Vergleichswert führt, Basis Angebote, Stufe M, indikativ',
    vw.verfahren === 'vergleichswert' && vw.basis === 'angebote' && vw.stufe === 'M' && vw.indikativ === true && !vw.nicht_gerechnet,
    JSON.stringify({ v: vw.verfahren, b: vw.basis, s: vw.stufe }));
  wert('B', 'B60', 'führender Wert = Angebotsindikation nach Abschlag (kein zweiter Abschlag)', c.vergleichswert_eur ?? null, mv.estimated, 0);
  pruefe('B', 'B60', 'Bezeichnung „Vergleichswert (indikativ, aus Angebotspreisen abgeleitet)", Basis bleibt angebote',
    c.bezeichnung === 'Vergleichswert (indikativ, aus Angebotspreisen abgeleitet)' && c.basis === 'angebote' && c.stufe === 'M', c.bezeichnung);
  wert('B', 'B60', 'Belastbarkeit 100 − 30 (Stufe M)', vw.belastbarkeit ? vw.belastbarkeit.pct : null, 70, 0);
  pruefe('B', 'B60', 'Grund nennt Abschlag (5,8 %, aktueller Marktdurchschnitt) und Ausnahme von § 25 Abs. 1, keine Datenquelle',
    /abzüglich 5,8 % Abschlag/.test(vw.grund || '') && /aktueller Marktdurchschnitt/.test(vw.grund || '') && /§ 25 Abs\. 1/.test(vw.grund || '')
      && !/ImmoScout|Immowelt|Portal|ImmoMetrica/i.test(JSON.stringify(vw)), vw.grund);
  pruefe('B', 'B60', 'Weg: genauer mit amtlichem Vergleichsfaktor, Stelle und Link',
    /Genauer geht es mit einem amtlichen Vergleichsfaktor/.test(vw.weg || '') && !!(vw.weg_quelle && vw.weg_quelle.url && vw.weg_quelle.ausschuss), JSON.stringify(vw.weg_quelle || null).slice(0, 120));
  pruefe('B', 'B60', 'Notiz „Führendes Verfahren: Vergleichswertverfahren (indikativ, aus Angebotspreisen abgeleitet, Stufe M)"',
    (r.notes || []).some((n) => /^Führendes Verfahren: Vergleichswertverfahren \(indikativ, aus Angebotspreisen abgeleitet, Stufe M\)\./.test(n)));
  /* ohne Abschlag (rohe Angebotspreise) fuehrt nichts - wie bisher */
  const roh = ccFall('etw', (a) => { delete a[3].market_value.angebot_abschlag; });
  pruefe('B', 'B60', 'ohne Abschlagsangabe: kein führendes Verfahren (wie bis v3241)',
    !!roh && !(roh.verfahrenswahl && roh.verfahrenswahl.verfahren) && (!roh.comparison || roh.comparison.bezeichnung === 'Marktpreisindikation aus Angebotspreisen'),
    roh && roh.verfahrenswahl ? String(roh.verfahrenswahl.verfahren) : 'keine Wahl');
  /* amtliche Grundlage geht vor: Register-Vergleichsfaktor */
  const amt = ccFall('etw', (a) => { a[4].register_vergleichsfaktor = { verfuegbar: true, wert_eur: 182500, faktor_qm: 2500,
    rechenweg: 'Prüfer', ausschuss: 'Prüfer-Ausschuss' }; });
  pruefe('B', 'B60', 'ETW mit Register-Vergleichsfaktor: amtlich führt (Basis Kaufpreise, keine Stufe M)',
    !!amt && amt.verfahrenswahl.verfahren === 'vergleichswert' && amt.verfahrenswahl.basis === 'kaufpreise' && !amt.verfahrenswahl.stufe
      && amt.comparison.vergleichswert_eur === 182500 && amt.comparison.bezeichnung === 'Vergleichswert (amtlicher Vergleichsfaktor)',
    amt ? JSON.stringify({ b: amt.verfahrenswahl.basis, w: amt.comparison.vergleichswert_eur }) : '');
  /* MFH und Wohnung im Zweifamilienhaus unveraendert */
  const mfh = ccFall('demo');
  pruefe('B', 'B60', 'MFH (demo): Ertragswert führt, Angebotszahl bleibt Marktpreisindikation',
    !!mfh && mfh.verfahrenswahl.verfahren === 'ertragswert' && mfh.comparison.bezeichnung === 'Marktpreisindikation aus Angebotspreisen' && !mfh.comparison.stufe);
  const zfh = ccFall('huellhorst');
  pruefe('B', 'B60', 'Wohnung im Objekt mit ≤ 2 WE (Hüllhorst): unverändert (wäre Sachwert)',
    !!zfh && zfh.verfahrenswahl.waere === 'sachwert' && zfh.comparison.bezeichnung === 'Marktpreisindikation aus Angebotspreisen');
});
/* B60b · KI-Text: der fuehrende Vergleichswert (Stufe M) ist die Kopfzahl */
{
  const KI = await lade('lib/ki_text_pruefung.js');
  const r = ccFall('etw');
  const Fk = KI.textFakten({ ref: C.faelle.etw.argumente[0], valuation: C.faelle.etw.argumente[3], cross_check: r });
  pruefe('B', 'B60', 'KI-Fakten: führend = vergleichswert, Kopfzahl = Angebotsindikation nach Abschlag',
    Fk.fuehrend === 'vergleichswert' && Fk.kopfwert === C.faelle.etw.argumente[3].market_value.estimated, JSON.stringify({ f: Fk.fuehrend, k: Fk.kopfwert }));
}

/* ══ v5450a2 · B60x ANGEBOTSWERT IMMER DANEBEN (Wunsch Portfolio-Strategie, 30.11.2026) ════════
   Der Angebotswert geht als eigenes Feld mit, auch neben einem amtlichen Wert. Er aendert weder
   das fuehrende Verfahren noch eine Zahl des Quercheck. Bericht- und Verlaufsweg liefern dasselbe. */
{
  const AW = await lade('lib/angebotswert_ausgabe.js');
  const mvE = C.faelle.etw.argumente[3].market_value;
  const amt = ccFall('etw', (a) => { a[4].register_vergleichsfaktor = { verfuegbar: true, wert_eur: 182500, faktor_qm: 2500,
    rechenweg: 'Prüfer', ausschuss: 'Prüfer-Ausschuss' }; });
  const vorher = JSON.stringify(amt);
  const a1 = AW.angebotswertAusBericht({ crossCheck: amt, valuation: C.faelle.etw.argumente[3], ref: C.faelle.etw.argumente[0], sale: { sample_size: 42 } });
  pruefe('B', 'B60x', 'amtlich + Angebotswert: Feld da, nicht führend, Stufe M, Wert = Angebotsindikation nach Abschlag',
    a1.verfuegbar === true && a1.fuehrend === false && a1.stufe === 'M' && a1.wert_eur === Math.round(mvE.estimated) && a1.anzahl_angebote === 42,
    JSON.stringify({ v: a1.verfuegbar, f: a1.fuehrend, w: a1.wert_eur }));
  wert('B', 'B60x', 'Abweichung zum amtlichen Vergleichswert (Angebot/amtlich − 1)', a1.abweichung_zum_amtlichen_vergleichswert_pct,
    Math.round((Math.round(mvE.estimated) / 182500 - 1) * 1000) / 10, 0.11);
  pruefe('B', 'B60x', 'Quercheck unverändert: führendes Verfahren amtlich, Vergleichswert 182.500, nichts mutiert',
    JSON.stringify(amt) === vorher && amt.verfahrenswahl.basis === 'kaufpreise' && amt.comparison.vergleichswert_eur === 182500);
  const m = ccFall('etw');
  const a2 = AW.angebotswertAusBericht({ crossCheck: m, valuation: C.faelle.etw.argumente[3], ref: C.faelle.etw.argumente[0] });
  pruefe('B', 'B60x', 'Stufe M: Angebotswert führt, keine Abweichung zu sich selbst',
    a2.fuehrend === true && a2.fuehrender_wert_eur === null && a2.abweichung_zum_fuehrenden_wert_pct === null);
  const d = ccFall('demo');
  const a3 = AW.angebotswertAusBericht({ crossCheck: d, valuation: C.faelle.demo.argumente[3], ref: C.faelle.demo.argumente[0] });
  pruefe('B', 'B60x', 'MFH: Ertragswert führt, Angebotswert daneben mit Abweichung zum Ertragswert',
    a3.verfuegbar && a3.fuehrend === false && a3.fuehrendes_verfahren === 'ertragswert' && a3.fuehrender_wert_eur === Math.round(d.ertragswert.value_eur)
      && a3.abweichung_zum_fuehrenden_wert_pct != null, JSON.stringify({ fv: a3.fuehrendes_verfahren, fw: a3.fuehrender_wert_eur, s: a3.segment, v: a3.verfuegbar }));
  const g = AW.angebotswertAusgabe({ segment: AW.segmentAusArt('gewerbe'), wert: 500000 });
  pruefe('B', 'B60x', 'Gewerbe: kein Angebotswert, Grund objektart', g.verfuegbar === false && g.grund === 'objektart');
  const k = AW.angebotswertAusgabe({ segment: 'etw', wert: null });
  pruefe('B', 'B60x', 'ohne Angebotspreise: null mit Grund', k.verfuegbar === false && k.grund === 'keine_angebote');
  /* Verlaufsweg (GET /objects/history, Spalten) = Berichtsweg */
  const zeile = { angebotswert_eur: mvE.estimated, market_value: mvE.estimated, market_value_low: mvE.low, market_value_high: mvE.high,
    market_value_roh: mvE.angebot_abschlag && mvE.angebot_abschlag.roh ? mvE.angebot_abschlag.roh.estimated : null,
    angebot_abschlag_pct: mvE.angebot_abschlag ? mvE.angebot_abschlag.pct : null, angebot_abschlag_herkunft: mvE.angebot_abschlag ? mvE.angebot_abschlag.herkunft : null,
    angebote_anzahl: 42, living_area: C.faelle.etw.argumente[0].living_area, property_type: 'wohnung',
    fuehrend: 'vergleichswert', fuehrend_basis: 'kaufpreise', vergleichswert_eur: 182500, amtlicher_vergleich_eur: 182500, amtlicher_vergleich_art: 'vergleichsfaktor_register' };
  const a4 = AW.angebotswertAusVerlauf(zeile);
  const ohne = (o) => { const c = { ...o }; delete c.stand; delete c.segment; return JSON.stringify(c); };
  pruefe('B', 'B60x', 'Verlaufsweg liefert dasselbe Feld wie der Berichtsweg', ohne(a4) === ohne(a1), ohne(a4).slice(0, 200) + ' | ' + ohne(a1).slice(0, 200));
  pruefe('B', 'B60x', 'keine Datenquelle im Feld', !/ImmoScout|Immowelt|GeoMap|RealEstatePilot|ImmoMetrica/i.test(JSON.stringify([a1, a2, a3, a4])));
}

/* ══ v3265 · B63 WERT JE WOHNUNG BEI AUFTEILUNG AUS DEM LETZTEN ABRUF „MARKTPREISE" ═══════════
   Marcel 09.11.2026: aufgeteilt → je Wohnung das Vergleichswertverfahren (Angebotspreise minus
   Abschlag, indikativ), der Ertragswert stützend. Ohne abgerechneten Abruf nimmt der freie Lauf
   das Angebotsniveau der Flächenklasse aus dem letzten gespeicherten Abruf (mb.potenzial_abrufe)
   und rechnet es durch DENSELBEN Kern (ValuationService, Abschlag lib/angebot_abschlag.js).
   Erfundenes Niveau (Prüfer): Bielefeld-Demo, Abruf 62 m² → 2.400 €/m² (Q 2.100/2.700, 31 Angebote). */
fallB('B63', () => {
  if (!PSM || typeof PSM._etwAusAbruf !== 'function') return pruefe('B', 'B63', 'PotenzialService._etwAusAbruf geladen', false, psGrund || 'fehlt');
  if (!VS) return pruefe('B', 'B63', 'ValuationService geladen', false, 'nicht geladen');
  const ref = klon(C.faelle.demo.argumente[0]);
  const abruf = { abgerufen_am: '2026-11-01T10:00:00Z', wohnungen: [
    { nr: 'G', art: 'gewerbe', wfl: 64, mpi_etw: { median_qm: 9999 } },
    { nr: '1', art: 'wohnen', wfl: 62, mpi_etw: { median_qm: 2400, q25_qm: 2100, q75_qm: 2700, stichprobe: 31 } }] };
  const m = PSM._etwAusAbruf({ rent: null }, ref, { art: 'wohnen', wfl: 64 }, abruf, true);
  const refW = Object.assign({}, ref, { property_type: 'etw', living_area: 64, units: 1, plot_area: null, garden_area: null,
    garages: 0, outdoor_parking: 0, purchase_price: null, monthly_net_rent: null, bom_eur: null, bom_grund: null, floor: null, vacancy: false });
  const dir = VS.compute(refW, { median_per_sqm: 2400, q25_per_sqm: 2100, q75_per_sqm: 2700, sample_size: 31 }, null, null).market_value;
  pruefe('B', 'B63', 'Wohnung 64 m² trifft die Flächenklasse des Abrufs (62 m²), Gewerbezeile zählt nicht', !!m && m.median_qm === 2400 && m.quelle === 'abruf',
    m ? JSON.stringify({ b: m.bestand, ab: m.abschlag_pct, roh: m.roh }) : 'kein Wert');
  wert('B', 'B63', 'Wert = derselbe Kern wie der Abruf (ValuationService ETW, mit Abschlag)', m ? m.bestand : null, dir.estimated, 0);
  pruefe('B', 'B63', 'Abschlag auf Angebotspreise angewandt (> 0 %), Wert unter dem Angebotsniveau', !!m && m.abschlag_pct > 0 && m.roh > m.bestand,
    m ? m.abschlag_pct + ' % · roh ' + m.roh + ' · ' + m.bestand + ' · ' + (m.abschlag_herkunft || '') : '');
  pruefe('B', 'B63', 'Zielbild über dem Bestand (Zustand modernisiert)', !!m && m.zielbild > m.bestand, m ? String(m.zielbild) : '');
  pruefe('B', 'B63', 'andere Flächenklasse (80 m²) → kein Wert, nie ein Nachbarniveau', PSM._etwAusAbruf({ rent: null }, ref, { art: 'wohnen', wfl: 80 }, abruf, false) === null);
  pruefe('B', 'B63', 'ohne Abruf → kein Wert', PSM._etwAusAbruf({ rent: null }, ref, { art: 'wohnen', wfl: 64 }, null, false) === null);
  const B = PSM._aufteilerBezeichnung;
  pruefe('B', 'B63', 'Summe nach Aufteilung benennt das führende Verfahren',
    B({ angebote: 3 }) === 'Vergleichswert (indikativ, aus Angebotspreisen abgeleitet)'
      && B({ amtlich: 2 }) === 'Vergleichswert (amtlicher Vergleichsfaktor)'
      && B({ angebote: 2, ertragswert: 1 }) === 'Vergleichswert (indikativ, aus Angebotspreisen abgeleitet), 1 × Ertragswert ersatzweise'
      && /^Ertragswert als Eigentumswohnung \(ersatzweise/.test(B({ ertragswert: 3 })), B({ angebote: 2, ertragswert: 1 }));
});

/* ══ v3283 · B64 MINDERMIETE JE WOHNUNG ALS boG (ImmoWertA 31 c) ═══════════════════════════════
   Nachgestellt Modul 26 (Mitschnitt DPM_REIHE_DATEN.zielbild26, MFH Bielefeld, 6 WE, 378 m², LZS 2,5 %,
   RND 18, Bodenwert 386.662 €, ETW-Zins 2,9 %). Wohnung 1: 68 m², Ist 408 € = 6,00 €/m² unter dem Band
   6,16–9,24 (Anker 7,70), Vergleichsmiete 7,80, letzte Erhöhung 04/2019. Bis v3282 als Eigentumswohnung
   Bestand 107.000 > Mieterhöhung 106.000 €, Anteil am Haus 114.437 > 108.005 €: der Bestand je Wohnung
   rechnete die marktübliche Miete ohne die Mindermiete, der Anteil verteilte den ganzen Hauswert nach dem
   Rohertrag. Muss gelten: Mieterhöhung ≥ Bestand, Bestand < Wert mit voller marktüblicher Miete. */
async function b64Lauf(mod, opt = {}) {
  if (!PSM || !CCS || !WPS || !WPS.WertParameterService) return null;
  const W = [
    { nr: '1', wfl: 68, miete_jahr: { bestand: 4896, mieterhoehung: 5630, zielbild: 7752 }, vgl_jahr: 6365, vgl_herkunft: 'eigene Angabe', soll558_jahr: 5630, letzte: '2019-04-01', mv_art: 'unbefristet' },
    { nr: '2', wfl: 58, miete_jahr: { bestand: 4320, mieterhoehung: 4968, zielbild: 4968 }, vgl_jahr: 5867, vgl_herkunft: 'Mietspiegel', soll558_jahr: 4968 },
    { nr: '3', wfl: 68, miete_jahr: { bestand: 5220, mieterhoehung: 6003, zielbild: 6003 }, vgl_jahr: 6879, vgl_herkunft: 'Mietspiegel', soll558_jahr: 6003 },
    { nr: '4', wfl: 58, miete_jahr: { bestand: 4104, mieterhoehung: 4720, zielbild: 4720 }, vgl_jahr: 5867, vgl_herkunft: 'Mietspiegel', soll558_jahr: 4720 },
    { nr: '5', wfl: 68, miete_jahr: { bestand: 0, mieterhoehung: 0, zielbild: 0 }, soll558_jahr: 0 },
    { nr: '6', wfl: 58, miete_jahr: { bestand: 4380, mieterhoehung: 5037, zielbild: 5037 }, vgl_jahr: 5867, vgl_herkunft: 'Mietspiegel', soll558_jahr: 5037 },
  ].map((w) => Object.assign({ art: 'wohnen', mea_pct: null, leer: false, vgl_marktmiete: false, letzte: null, letzte_betrag: null, mv_art: null }, w));
  if (mod) mod(W);
  const markt = opt.markt || 7.7, lzsH = opt.lzs || 2.5;
  const band = { unten_qm: Math.round(markt * 0.8 * 100) / 100, oben_qm: Math.round(markt * 1.2 * 100) / 100, anker_qm: markt, band_pct: 20, anker_stufe: 'satz_mittel', anker_etikett: 'Ø Miete des Liegenschaftszinssatzes' };
  const st = new Date('2026-11-10T00:00:00Z'), kapp = { pct: 15, text: 'Kappungsgrenze 15 % in 3 Jahren' };
  const q = (w) => w.miete_jahr.bestand / 12 / w.wfl;
  const posten = W.filter((w) => w.miete_jahr.bestand > 0 && (q(w) < band.unten_qm || q(w) > band.oben_qm)).map((w) => ({ nr: w.nr, nutzung: 'wohnen', ist_jahr: w.miete_jahr.bestand,
    differenz_jahr: w.miete_jahr.bestand - markt * w.wfl * 12, letzte_erhoehung: w.letzte, mv_art: w.mv_art, befristet_bis: w.befristet_bis || null }));
  const mb = CCS.mietabweichungBog(posten, lzsH, 18, st, { kappung: kapp });
  const roh = W.reduce((a, w) => a + (q(w) > 0 && q(w) >= band.unten_qm && q(w) <= band.oben_qm ? w.miete_jahr.bestand : markt * w.wfl * 12), 0);
  const ein = { objektart: 'mfh', baujahr: 1960, baustatus: null, wohnflaeche_qm: 378, anzahl_we: 6, stichtag_jahr: 2026, miete_markt_jahr: Math.round(roh),
    gewerbe_jahr: null, stellplatz_anz: 0, zusatz_jahr: null, sonstige_jahr: null, rnd_jahre: 18, gnd_jahre: 80, lzs_pct: lzsH, lzs_stufe: 'A', lzs_quelle: 'Prüffall', bwk_modus: 'normiert',
    bog_posten: mb.angesetzt_eur ? [{ pos: 'besonderes objektspezifisches Merkmal: Mietabweichung Wohnungen', wert: mb.angesetzt_eur }] : [] };
  const wb = { ref: { ags: '05711000', units: 6, living_area: 378, property_type: 'mfh' }, cross_check: { ertragswert: {} }, valuation: null,
    ertragswert_eingabe: { ein, bodenwert: { vollstaendig: true, wert: 386662 }, wohnflaeche_wohnen: 378, miete_qm: 6.87, miete_band: band, markt_qm: markt,
      miet_bog: mb, stichtag: '2026-11-10', kappung: kapp } };
  const auftrag = { varianten: [{ key: 'mieterhoehung', miete_wohnen_jahr: 26358, mod_punkte_plus: 0, kosten: 0 }, { key: 'zielbild', miete_wohnen_jahr: 28480, mod_punkte_plus: 0.7, kosten: 20000 }],
    wohnungen: W, aufteilung: { aktiv: true, kosten_eur: 10800 } };
  const S = WPS.WertParameterService, alt = { lz: S.liegenschaftszins, ho: S.hole };
  S.liegenschaftszins = async () => ({ wert: 2.9, stufe: 'A', quelle: 'Prüffall ETW-Zins', ausschuss: 'Gutachterausschuss (Prüffall)' });
  S.hole = async () => null;
  try { return await PSM.PotenzialService.rechne(wb, auftrag); } finally { S.liegenschaftszins = alt.lz; S.hole = alt.ho; }
}
let B64 = null, B64o = null, B64g = '';
try {
  B64 = await b64Lauf();
  /* Gegentest Mehrmiete: Wohnung 3 zahlt 10,00 €/m² (über dem Band) - ohne Laufzeit kein Ansatz (E2), befristet bis 12/2029 ein Mehrertrag */
  B64o = [await b64Lauf((W) => { W[2].miete_jahr.bestand = 8160; }), await b64Lauf((W) => { W[2].miete_jahr.bestand = 8160; W[2].befristet_bis = '2029-12-31'; })];
} catch (e) { B64g = e.message.slice(0, 120); }
fallB('B64', () => {
  if (!B64 || !B64.wohnungen) return pruefe('B', 'B64', 'Potenzial-Lauf Modul 26 nachgestellt', false, B64g || 'kein Ergebnis');
  const w1 = B64.wohnungen[0], w4 = B64.wohnungen[3], w5 = B64.wohnungen[4], e1 = w1.als_etw || {}, a1 = w1.anteil_am_haus || {};
  wert('B', 'B64', 'Haus Bestand wie Mitschnitt (580.000 €)', B64.haus.bestand.wert, 580000, 0);
  wert('B', 'B64', 'Haus Mieterhöhung wie Mitschnitt (630.000 €)', B64.haus.mieterhoehung.wert, 630000, 0);
  pruefe('B', 'B64', 'Wohnung 1 (6,00 €/m² unter dem Band 6,16–9,24) als Eigentumswohnung: Mieterhöhung ≥ Bestand', e1.mieterhoehung >= e1.bestand && e1.bestand > 0,
    e1.bestand + ' / ' + e1.mieterhoehung + ' (bis v3282: 107.000 / 106.000)');
  pruefe('B', 'B64', 'Wohnung 1, Anteil am Haus: Mieterhöhung ≥ Bestand', a1.mieterhoehung >= a1.bestand, a1.bestand + ' / ' + a1.mieterhoehung + ' (bis v3282: 114.437 / 108.005)');
  const m1 = w1.mietabweichung_etw && w1.mietabweichung_etw.bestand;
  pruefe('B', 'B64', 'Wohnung 1 Bestand: boG Mindermiete negativ, Bestand unter dem Wert mit voller marktüblicher Miete (Zielbild gleicher Miete, ohne boG)',
    !!m1 && m1.wert < 0 && e1.bestand < e1.zielbild, m1 ? m1.wert + ' €, ' + e1.bestand + ' < ' + e1.zielbild : 'kein boG');
  pruefe('B', 'B64', 'Rechenweg-Satz: „Mindermiete (ImmoWertA 31 c)“, Laufzeit bis 02/2030, ETW-Zins 2,9 %', !!m1 && /Mindermiete \(ImmoWertA 31 c\) −/.test(m1.satz) && /bis 02\/2030/.test(m1.satz) && /2,9 %/.test(m1.satz), m1 && m1.satz);
  pruefe('B', 'B64', 'Wohnung 4 (5,90 €/m², ohne Historie): Mieterhöhung ≥ Bestand, als ETW und als Anteil', w4.als_etw.mieterhoehung >= w4.als_etw.bestand && w4.anteil_am_haus.mieterhoehung >= w4.anteil_am_haus.bestand,
    w4.als_etw.bestand + '/' + w4.als_etw.mieterhoehung + ' · ' + w4.anteil_am_haus.bestand + '/' + w4.anteil_am_haus.mieterhoehung);
  pruefe('B', 'B64', 'leere Wohnung 5 (gleiche Miete in allen Stufen): Anteil am Haus bleibt (±1 %; bis v3282 114.426 → 106.606)',
    Math.abs(w5.anteil_am_haus.mieterhoehung / w5.anteil_am_haus.bestand - 1) < 0.01, w5.anteil_am_haus.bestand + ' / ' + w5.anteil_am_haus.mieterhoehung);
  ['bestand', 'mieterhoehung', 'zielbild'].forEach((s) => wert('B', 'B64', 'Summe der Anteile = Hauswert (ungerundet) ' + s, B64.wohnungen.reduce((a, w) => a + w.anteil_am_haus[s], 0), B64.haus[s].wert_ungerundet, 6));
  const ma = w1.mietabweichung && w1.mietabweichung.bestand;
  wert('B', 'B64', 'Anteil am Haus: boG der Wohnung 1 = Bestandszeile des Hauses (Zins 2,5 %)', ma ? ma.wert : null, -2219, 0);
  if (!B64o || !B64o[0] || !B64o[1]) return pruefe('B', 'B64', 'Gegentest Mehrmiete gelaufen', false, B64g || 'kein Ergebnis');
  const o0 = B64o[0].wohnungen[2], o1 = B64o[1].wohnungen[2];
  pruefe('B', 'B64', 'Mehrmiete (10,00 €/m²) ohne Laufzeit: kein boG je Wohnung (E2), Bestand = Mieterhöhung', !(o0.mietabweichung_etw && o0.mietabweichung_etw.bestand) && o0.als_etw.bestand === o0.als_etw.mieterhoehung,
    JSON.stringify(o0.als_etw));
  const ob = o1.mietabweichung_etw && o1.mietabweichung_etw.bestand;
  pruefe('B', 'B64', 'Mehrmiete befristet bis 12/2029: Mehrertrag als boG (+), in Bestand und Mieterhöhung gleich', !!ob && ob.art === 'overrent' && ob.wert > 0
    && o1.als_etw.bestand === o1.als_etw.mieterhoehung && o1.als_etw.bestand > o0.als_etw.bestand, ob ? ob.satz + ' · ' + JSON.stringify(o1.als_etw) : 'kein boG');
});

/* ══ v3287 · B65 ZIELBILD NIE UNTER DER MIETERHÖHUNG ═══════════════════════════════════════════
   Modul 26 live auf Staging 11.11.2026 mit dem Satz 2024 (LZS 2,6 %, Ø Miete 7,30, Band 5,84–8,76; Stichtag
   = Kaufdatum 01.01.2025): Haus Zielbild 600.000 < Mieterhöhung 625.000 €. Wohnung 1 Zielmiete 9,50 €/m² über
   dem Band -> Anker 7,30, die Mieterhöhung rechnet die Vergleichsmiete 7,80. Muss gelten: Zielbild ≥ Mieterhöhung
   ≥ Bestand, je Haus und je Wohnung (ImmoWertA 31 b: die zulässigen Erhöhungen sind marktüblich erzielbar). */
let B65 = null, B65g = '';
try { B65 = await b64Lauf(null, { markt: 7.3, lzs: 2.6 }); } catch (e) { B65g = e.message.slice(0, 120); }
fallB('B65', () => {
  if (!B65 || !B65.wohnungen) return pruefe('B', 'B65', 'Potenzial-Lauf Modul 26 (Satz 2024) nachgestellt', false, B65g || 'kein Ergebnis');
  const H = B65.haus, w1 = B65.wohnungen[0];
  pruefe('B', 'B65', 'Haus: Zielbild ≥ Mieterhöhung ≥ Bestand', H.zielbild.wert >= H.mieterhoehung.wert && H.mieterhoehung.wert >= H.bestand.wert,
    H.bestand.wert + ' / ' + H.mieterhoehung.wert + ' / ' + H.zielbild.wert + ' (live 11.11. vor v3287: 545.000 / 625.000 / 600.000)');
  pruefe('B', 'B65', 'Wohnung 1: Zielbild-Miete nie unter der Zielmiete der Mieterhöhung (Vergleichsmiete 7,80 statt Anker 7,30)', w1.miete_jahr.zielbild >= w1.miete_jahr.mieterhoehung,
    JSON.stringify(w1.miete_jahr));
  const fehl = [];
  B65.wohnungen.forEach((w) => ['als_etw', 'anteil_am_haus'].forEach((k) => { const v = w[k] || {};
    if (!(v.zielbild >= v.mieterhoehung && v.mieterhoehung >= v.bestand)) fehl.push(w.nr + ' ' + k + ' ' + JSON.stringify(v)); }));
  pruefe('B', 'B65', 'alle Wohnungen, als ETW und als Anteil: Zielbild ≥ Mieterhöhung ≥ Bestand', !fehl.length,
    fehl.length ? fehl.join(' | ') : 'Wohnung 1 ETW ' + JSON.stringify(w1.als_etw) + ' · Anteil ' + JSON.stringify(w1.anteil_am_haus));
});

/* ══ v3322 · B66 AUFGETEILT → VERGLEICHSWERT JE EINHEIT FÜHRT, ERTRAGSWERT STÜTZT ═══════════════
   Marcel 12.11.2026: „wenn aufgeteilt … dass die ganzen Wohnungen einzeln über das Vergleichswertverfahren
   gerechnet und angegeben werden". Ein amtliches Anwendungsbeispiel für die SUMME je Einheit gibt es nicht;
   Prüfmaß ist die Hand-Rechnung nach der Rangfolge je Wohnung (§ 20/§ 24 ImmoWertV amtliche Kaufpreisbasis,
   § 25 Abs. 1: Angebotspreise nur mit Abschlag, sonst Ertragswert ersatzweise; Gewerbe mit Anteil am Haus):
     W1 Vergleichsfaktor 150.000 · W2 Immobilienrichtwert 160.000 · W3 Angebote mit 10 % Abschlag 145.000 ·
     W4 Angebote OHNE Abschlag → Ertragswert ersatzweise 135.000 · W5 Gewerbe Anteil 80.000 · W6 ohne Wert
     Summe 670.000, Kosten 9.000 → Aufteilerwert 661.000, Haus 600.000 → Potenzial 61.000, unvollständig (W6).
   Dazu der ganze Lauf (B64-Prüffall, aufgeteilt, ohne Vergleichsbasis): Summe = Σ Ertragswert als ETW,
   ersatzweise benannt. Nie ein Nachbarwert: W6 bleibt ohne Wert. */
fallB('B66', () => {
  const R = PSM && PSM._aufteilerRechnen;
  if (typeof R !== 'function') return pruefe('B', 'B66', 'PotenzialService._aufteilerRechnen geladen', false, psGrund || 'fehlt');
  const W = [
    { nr: '1', art: 'wohnen', wfl: 60, vergleich_etw: { bestand: { wert: 150000, faktor_qm: 2500, ausschuss: 'Der Gutachterausschuss Prüfstadt', stufe: 'A' } }, als_etw: { bestand: 140000 } },
    { nr: '2', art: 'wohnen', wfl: 70, vergleich_etw: { bestand: { wert: 160000, faktor_qm: 2286, quelle: 'Immobilienrichtwert', ausschuss: 'Der Gutachterausschuss Prüfstadt', stufe: 'A' } }, als_etw: { bestand: 150000 } },
    { nr: '3', art: 'wohnen', wfl: 63, mpi_etw: { bestand: 145000, zielbild: 160000, abschlag_pct: 10, median_qm: 2558, quelle: 'abruf' }, als_etw: { bestand: 138000 } },
    { nr: '4', art: 'wohnen', wfl: 70, mpi_etw: { bestand: 170000, abschlag_pct: 0 }, als_etw: { bestand: 135000 } },
    { nr: 'G', art: 'gewerbe', wfl: 50, anteil_am_haus: { bestand: 80000 } },
    { nr: '6', art: 'wohnen', wfl: 55, vergleich_etw: { bestand: { wert: null, offen: ['Geschosslage'] } }, als_etw: { bestand: null } },
  ];
  const T = R(W, { bestand: { summe: 1 } }, { bestand: { wert: 600000 }, zielbild: { wert: 650000 } }, 9000, ['bestand', 'zielbild']);
  const t = T.bestand || {};
  wert('B', 'B66', 'Summe der Einzelwerte (Hand-Rechnung 670.000 €)', t.summe, 670000, 0);
  wert('B', 'B66', 'Aufteilerwert = Summe − Kosten der Aufteilung (661.000 €)', t.wert, 661000, 0);
  wert('B', 'B66', 'Aufteilungspotenzial gegen das Haus als Ganzes (61.000 €)', t.potenzial, 61000, 0);
  pruefe('B', 'B66', 'Wohnung ohne Wert → Summe unvollständig, kein Ersatzwert', t.vollstaendig === false && W[5].fuehrend.bestand.wert === null, JSON.stringify(t.zaehl));
  pruefe('B', 'B66', 'Rangfolge je Wohnung: Vergleichsfaktor · Immobilienrichtwert · Angebote mit Abschlag · Ertragswert ersatzweise · Gewerbe',
    W.map((w) => w.fuehrend.bestand.verfahren).join(',') === 'vergleichswert_amtlich,vergleichswert_amtlich,vergleichswert_angebote,ertragswert_etw,anteil_haus,',
    W.map((w) => w.fuehrend.bestand.verfahren).join(','));
  pruefe('B', 'B66', 'Angebotspreise ohne Abschlag führen nicht (§ 25 Abs. 1 ImmoWertV)', W[3].fuehrend.bestand.ersatzweise === true && W[3].fuehrend.bestand.wert === 135000);
  pruefe('B', 'B66', 'Ertragswert der Wohnung stützt den Vergleichswert (W1 140.000, W3 138.000)', W[0].fuehrend.bestand.stuetzend === 140000 && W[2].fuehrend.bestand.stuetzend === 138000 && W[3].fuehrend.bestand.stuetzend === null);
  pruefe('B', 'B66', 'Immobilienrichtwert heißt so (nicht „Vergleichsfaktor“), Herkunft mit Ausschuss und Stufe',
    W[1].fuehrend.bestand.bezeichnung === 'Vergleichswert (Immobilienrichtwert)' && /^Immobilienrichtwert 2\.286 €\/m² · Gutachterausschuss Prüfstadt · Stufe A$/.test(W[1].fuehrend.bestand.herkunft), W[1].fuehrend.bestand.herkunft);
  pruefe('B', 'B66', 'Angebotswert als indikativ gekennzeichnet, mit Abschlag in der Herkunft', W[2].fuehrend.bestand.indikativ === true && /abzüglich 10 % Abschlag, indikativ$/.test(W[2].fuehrend.bestand.herkunft), W[2].fuehrend.bestand.herkunft);
  pruefe('B', 'B66', 'Name der Summe nennt beide amtlichen Wege, Angebote und Ersatz', t.bezeichnung === 'Vergleichswert (amtlicher Vergleichsfaktor/Immobilienrichtwert und aus Angebotspreisen), 1 × Ertragswert ersatzweise', t.bezeichnung);
  pruefe('B', 'B66', 'Stufe ohne Ertragswert-Lauf der Aufteilung (je_stufe fehlt) → kein Aufteilerwert', !T.zielbild);
  pruefe('B', 'B66', 'nur Immobilienrichtwert → „Vergleichswert (Immobilienrichtwert)“', PSM._aufteilerBezeichnung({ amtlich: 2, irw: 2 }) === 'Vergleichswert (Immobilienrichtwert)');
  /* der ganze Lauf: B64-Prüffall aufgeteilt, ohne Vergleichsbasis → Ertragswert als ETW ersatzweise */
  const A = B64 && B64.aufteilung;
  if (!A || !A.aufteiler || !A.aufteiler.bestand) return pruefe('B', 'B66', 'Lauf B64 aufgeteilt mit Aufteilerwert', false, B64g || 'kein aufteiler');
  const sEtw = B64.wohnungen.reduce((a, w) => a + (w.als_etw && w.als_etw.bestand > 0 ? w.als_etw.bestand : 0), 0);
  wert('B', 'B66', 'Lauf: Summe nach Aufteilung = Σ Ertragswert als ETW (ohne Vergleichsbasis)', A.aufteiler.bestand.summe, sEtw, 0);
  pruefe('B', 'B66', 'Lauf: ersatzweise benannt, nie „Vergleichswert“ ohne Vergleichsbasis', /^Ertragswert als Eigentumswohnung \(ersatzweise/.test(A.aufteiler.bestand.bezeichnung || ''), A.aufteiler.bestand.bezeichnung);
});

/* ══ v6110 · B-ST12 · STUFE 1 UND 2 OHNE SACHWERT, AUCH BEIM LESEN (lib/stufe_umfang.js, GET /reports/one) ══
   Marcel 04.12.2026: „Stufe 1 und 2 bekommen keinen Sachwert“. Alte Berichte (vor v1435) tragen den Quercheck noch. */
const SU = await import(pathToFileURL(path.join(SRC, 'lib/stufe_umfang.js')).href);
fallB('B-ST12', () => {
  const alt = (st) => ({ ref: { wert_stufe: st }, cross_check: { available: true, sachwert: { available: true, value_eur: 242274 }, ertragswert: { available: true, value_eur: 193940 } },
    erbbaurecht: { ok: true, basis: 'sachwert', erbbaurechtswert: 1 }, erbbaurecht_mpi: { ok: true, basis: 'marktpreisindikation', erbbaurechtswert: 2 } });
  for (const st of [1, 2]) {
    const d = SU.umfangDerStufe(alt(st));
    pruefe('B', 'B-ST12', 'Stufe ' + st + ': gespeicherter Sachwert wird nicht ausgegeben', d.cross_check.nicht_im_umfang === true && !d.cross_check.sachwert && d.cross_check.stufe === st
      && d.erbbaurecht.basis === 'marktpreisindikation', JSON.stringify(d.cross_check).slice(0, 120));
  }
  const d3 = SU.umfangDerStufe(alt(3));
  pruefe('B', 'B-ST12', 'Stufe 3: Sachwert bleibt', d3.cross_check.sachwert.value_eur === 242274 && d3.erbbaurecht.basis === 'sachwert');
  const dOhne = SU.umfangDerStufe({ ref: {}, cross_check: { available: true, sachwert: { available: true, value_eur: 1 } } });
  pruefe('B', 'B-ST12', 'ohne Stufenangabe unverändert (kein Raten)', dOhne.cross_check.sachwert.value_eur === 1);
  pruefe('B', 'B-ST12', 'Grund ohne Gedankenstrich und Semikolon', !/[–;]/.test(SU.GRUND_NICHT_IM_UMFANG));
});

/* ══ EBENE C ═════════════════════════════════════════════════════════ */
const auszug = (cc) => {
  const e = (cc && cc.ertragswert) || {}, s = (cc && cc.sachwert) || {};
  return {
    ertragswert: e.available ? e.value_eur : null,
    rohertrag: e.available ? e.rohertrag_pa_eur : null,
    bwk: e.available ? e.bwk_pa_eur : null,
    reinertrag: e.available ? e.reinertrag_pa_eur : null,
    lzs_pct: e.available ? e.liegenschaftszins_pct : null,
    rnd_jahre: e.available ? e.restnutzungsdauer_jahre : null,
    vervielfaeltiger: e.available ? e.vervielfaeltiger : null,
    bodenwert: e.available ? (e.bodenwert_eur ?? null) : null,
    sachwert: s.available ? (s.value_eur ?? null) : null,
  };
};
if (EINFRIEREN) {
  const fang = JSON.parse(fs.readFileSync(EINFRIEREN, 'utf8'));
  const alt = F.ebene_c && F.ebene_c.faelle ? F.ebene_c.faelle : {};
  const neu = {};
  for (const [name, v] of Object.entries(fang)) {
    if (!v.argumente) continue;
    neu[name] = { markt: v.markt, erfasst: v.ergebnis, frueher: (alt[name] && alt[name].frueher) || null,
                  anmerkung: (alt[name] && alt[name].anmerkung) || null,
                  soll: auszug(compute(...mitSatz(klon(v.argumente)))), argumente: '__ARG_' + name + '__' };
  }
  F.ebene_c = Object.assign({}, F.ebene_c || {}, { stand: '2026-10-21', faelle: neu });
  /* die Argumente je Fall in EINER Zeile - sonst wird die Datei 20.000 Zeilen lang */
  let text = JSON.stringify(F, null, 2);
  for (const [name, v] of Object.entries(fang)) {
    if (v.argumente) text = text.replace('"__ARG_' + name + '__"', () => JSON.stringify(v.argumente));
  }
  fs.writeFileSync(FALLDATEI, text + '\n');
  console.log('Ebene C eingefroren: ' + Object.keys(neu).length + ' Fälle → ' + path.relative(WURZEL, FALLDATEI));
  process.exit(0);
}
for (const [name, fall] of Object.entries(C.faelle || {})) {
  E.C.faelle++;
  try {
    const ist = auszug(compute(...mitSatz(klon(fall.argumente))));
    for (const [k, soll] of Object.entries(fall.soll)) {
      const tol = (k === 'lzs_pct' || k === 'rnd_jahre' || k === 'vervielfaeltiger') ? 0.0001 : 0;
      wert('C', name, k, ist[k] ?? null, soll, tol);
    }
  } catch (err) { pruefe('C', name, 'Lauf', false, 'Ausnahme: ' + err.message); }
}

/* ══ v6120 · B-ZV · NUR DAS FUEHRENDE UND DAS STUETZENDE VERFAHREN (lib/zwei_verfahren.js) ══════════════
   Marcel 04.12.2026: „nur das führende und das unterstützende Verfahren angeben“. Regel v3201e/E7: Ertrag → Sach,
   sonst Vergleich · Sach → Vergleich, sonst Ertrag · Vergleich → Ertrag, sonst Sach · `weitere` vorn. Das dritte
   Verfahren liegt intern (Beleihungswert), nie im Payload-Teil, den Ansichten und KI lesen. */
const ZV = await import(pathToFileURL(path.join(SRC, 'lib/zwei_verfahren.js')).href);
const BW6120 = await import(pathToFileURL(path.join(SRC, 'lib/beleihungswert.js')).href);
fallB('B-ZV', () => {
  const efh = () => ({ available: true, notes: ['Führendes Verfahren: Sachwertverfahren. x', 'Bewirtschaftungskosten mit der Quote von 25,6 % gerechnet.', 'Außenanlagen angesetzt mit 6 %.'],
    verfahrenswahl: { verfahren: 'sachwert', weitere: ['vergleichswert'] },
    sachwert: { available: true, value_eur: 400000, marktangepasst: true }, ertragswert: { available: true, value_eur: 350000, liegenschaftszins_pct: 2.5 },
    vergleichswert_irw: { verfuegbar: true, vergleichswert_eur: 420000 },
    comparison: { basis: 'kaufpreise', vergleichswert_eur: 420000, angebotswert_eur: 450000, sachwert_eur: 400000, ertragswert_eur: 350000, min_eur: 350000, max_eur: 420000, spread_pct: 20 },
    assumptions: { liegenschaftszins: 0.025, sachwertfaktor: 1.1 },
    quellen_nachweis: [{ vermerk: 'GAA A', kennzahlen: ['Liegenschaftszinssatz'] }, { vermerk: 'GAA B', kennzahlen: ['Sachwertfaktor', 'Liegenschaftszinssatz'] }, { vermerk: 'GAA C', kennzahlen: ['Immobilienrichtwert und Umrechnungskoeffizienten'] }] });
  const a = ZV.zweiVerfahren(efh());
  pruefe('B', 'B-ZV', 'EFH: Sachwert führt, Vergleichswert (IRW) stützt, Ertragswert nicht ausgewiesen',
    a.zwei_verfahren.fuehrend === 'sachwert' && a.zwei_verfahren.stuetzend === 'vergleichswert' && a.ertragswert.available === false && a.ertragswert.nicht_ausgewiesen === true
    && a.intern_verfahren.ertragswert.value_eur === 350000, JSON.stringify(a.zwei_verfahren));
  wert('B', 'B-ZV', 'EFH: Abweichung Vergleichswert zum Sachwert in %', a.verfahrenswahl.stuetzend_abweichung_pct, 5, 0);
  pruefe('B', 'B-ZV', 'EFH: Vergleichsblock nur zwei Verfahren (Spanne 400.000 bis 420.000)', a.comparison.ertragswert_eur === null && a.comparison.min_eur === 400000 && a.comparison.max_eur === 420000 && a.comparison.spread_pct === 5);
  pruefe('B', 'B-ZV', 'EFH: Liegenschaftszins nicht mehr im Quellennachweis, Sachwertfaktor und IRW bleiben',
    a.quellen_nachweis.length === 2 && a.quellen_nachweis[0].vermerk === 'GAA B' && a.quellen_nachweis[0].kennzahlen.join() === 'Sachwertfaktor' && a.quellen_nachweis[1].vermerk === 'GAA C', JSON.stringify(a.quellen_nachweis));
  pruefe('B', 'B-ZV', 'EFH: Annahme Liegenschaftszins nur intern', a.assumptions.liegenschaftszins === null && a.intern_verfahren.assumptions.liegenschaftszins === 0.025 && a.assumptions.sachwertfaktor === 1.1);
  pruefe('B', 'B-ZV', 'Notiz stützend direkt hinter der führenden, mit Abweichung', a.notes[1] === 'Stützendes Verfahren: Vergleichswertverfahren, +5 % zum führenden Sachwertverfahren.', a.notes.join(' | '));
  pruefe('B', 'B-ZV', 'Hinweis zum Ertragswert (Bewirtschaftungskosten) nur intern, Hinweis zum Sachwert bleibt',
    a.notes.indexOf('Bewirtschaftungskosten mit der Quote von 25,6 % gerechnet.') < 0 && a.notes.indexOf('Außenanlagen angesetzt mit 6 %.') >= 0
    && a.intern_verfahren.notes.length === 1, JSON.stringify(a.notes));
  pruefe('B', 'B-ZV', 'KI-Prompt: intern_verfahren fällt beim Serialisieren weg', !/intern_verfahren|350000/.test(JSON.stringify({ cross_check: a }, ZV.ohneIntern)));
  const b = ZV.zweiVerfahren(a);
  pruefe('B', 'B-ZV', 'doppelt angewandt: unverändert (idempotent)', b === a && b.intern_verfahren.ertragswert.value_eur === 350000 && b.notes.filter((n) => /^Stützendes/.test(n)).length === 1);
  const bi = BW6120.eingabenAusBericht(a, { objektart: 'efh' });
  pruefe('B', 'B-ZV', 'Beleihungswert liest den intern liegenden Ertragswert (BelWertV § 4)', !!bi && JSON.stringify(bi).indexOf('350000') >= 0, bi ? JSON.stringify(bi).slice(0, 160) : 'null');
  /* MFH: Ertrag führt, Sachwert ohne Faktor nicht maßgeblich (v3043), kein Vergleich -> nur ein Verfahren mit Grund */
  const m = ZV.zweiVerfahren({ available: true, notes: [], verfahrenswahl: { verfahren: 'ertragswert', weitere: [] },
    ertragswert: { available: true, value_eur: 740000 }, sachwert: { available: false, nicht_massgeblich: true, grund: 'x' },
    sachwert_nicht_massgeblich: { available: true, value_eur: 910000 }, comparison: { basis: 'angebote', vergleichswert_eur: 795000, angebotswert_eur: 795000 } });
  pruefe('B', 'B-ZV', 'MFH ohne zweites Verfahren: nur der Ertragswert, Grund ohne „–“ und „;“',
    m.zwei_verfahren.fuehrend === 'ertragswert' && m.zwei_verfahren.stuetzend === null && /Sachwertfaktor/.test(m.verfahrenswahl.stuetzend_grund) && !/[–;]/.test(m.verfahrenswahl.stuetzend_grund), m.verfahrenswahl.stuetzend_grund);
  pruefe('B', 'B-ZV', 'MFH: der nicht maßgebliche Sachwert liegt nicht mehr im Payload', !m.sachwert_nicht_massgeblich && m.intern_verfahren.sachwert_nicht_massgeblich.value_eur === 910000);
  pruefe('B', 'B-ZV', 'MFH: Marktpreisindikation (Angebote) ist kein Verfahren, spread über ein Verfahren = null', m.comparison.spread_pct === null && m.comparison.vergleichswert_eur === 795000);
  /* MFH mit IRW und marktangepasstem Sachwert: `weitere` (E7) geht vor -> Vergleichswert stützt, Sachwert nicht ausgewiesen */
  const mi = ZV.zweiVerfahren({ available: true, notes: [], verfahrenswahl: { verfahren: 'ertragswert', weitere: ['vergleichswert'] },
    ertragswert: { available: true, value_eur: 700000 }, sachwert: { available: true, value_eur: 650000, marktangepasst: true },
    vergleichswert_irw: { verfuegbar: true, vergleichswert_eur: 760000 }, comparison: { basis: 'kaufpreise', vergleichswert_eur: 760000, angebotswert_eur: 800000 } });
  pruefe('B', 'B-ZV', 'MFH mit IRW: Vergleichswert stützt (weitere), Sachwert nicht ausgewiesen', mi.zwei_verfahren.stuetzend === 'vergleichswert' && mi.sachwert.nicht_ausgewiesen === true, JSON.stringify(mi.zwei_verfahren));
  /* ETW Stufe M: Vergleichswert aus Angeboten führt, Ertragswert stützt */
  const e = ZV.zweiVerfahren({ available: true, notes: [], verfahrenswahl: { verfahren: 'vergleichswert', basis: 'angebote' },
    ertragswert: { available: true, value_eur: 150000 }, sachwert: { available: false, nicht_massgeblich: true },
    comparison: { basis: 'angebote', vergleichswert_eur: 160000, angebotswert_eur: 160000 } });
  pruefe('B', 'B-ZV', 'ETW Stufe M: Vergleichswert führt, Ertragswert stützt (−6,2 %)', e.zwei_verfahren.fuehrend === 'vergleichswert' && e.zwei_verfahren.stuetzend === 'ertragswert' && e.verfahrenswahl.stuetzend_abweichung_pct === -6.2, JSON.stringify(e.zwei_verfahren));
  /* EFH mit IRW, Vergleich führt und Ertragswert stützt; der amtliche Vergleichswert als DRITTES Verfahren wird zur Angebotsindikation */
  const v3 = ZV.zweiVerfahren({ available: true, notes: [], verfahrenswahl: { verfahren: 'ertragswert', weitere: [] },
    ertragswert: { available: true, value_eur: 500000 }, sachwert: { available: true, value_eur: 480000, marktangepasst: true },
    register_vergleichsfaktor: { verfuegbar: true, vergleichswert_eur: 530000, hinweis: 'VF-Hinweis' },
    comparison: { basis: 'kaufpreise', vergleichswert_eur: 530000, angebotswert_eur: 560000, amtlicher_vergleich: { wert_eur: 530000 } } });
  pruefe('B', 'B-ZV', 'drittes Verfahren Vergleichswert: Block zeigt die Angebotsindikation, amtlicher Wert intern',
    v3.zwei_verfahren.stuetzend === 'sachwert' && v3.comparison.basis === 'angebote' && v3.comparison.vergleichswert_eur === 560000 && v3.register_vergleichsfaktor.verfuegbar === false
    && v3.intern_verfahren.vergleichswert.comparison.vergleichswert_eur === 530000, JSON.stringify(v3.comparison).slice(0, 160));
  /* kein führendes Verfahren (EFH ohne NHK-Gebäudeart, v6110: waere sachwert): nur eines zur Plausibilisierung */
  const n = ZV.zweiVerfahren({ available: true, notes: [], verfahrenswahl: { verfahren: null, waere: 'sachwert', nicht_gerechnet: true },
    ertragswert: { available: true, value_eur: 300000 }, sachwert: { available: false, grund_code: 'nhk_angaben_fehlen' }, comparison: { basis: 'angebote', vergleichswert_eur: 320000 } });
  pruefe('B', 'B-ZV', 'ohne führendes Verfahren: Ertragswert zur Plausibilisierung', n.zwei_verfahren.fuehrend === null && n.zwei_verfahren.stuetzend === 'ertragswert' && n.verfahrenswahl.plausibilisierung === true, JSON.stringify(n.zwei_verfahren));
  pruefe('B', 'B-ZV', 'Stufe 1/2 (nicht im Umfang) unberührt', !ZV.zweiVerfahren({ available: false, nicht_im_umfang: true }).zwei_verfahren);
  pruefe('B', 'B-ZV', 'Gründe ohne „–“ und „;“', !/[–;]/.test(a.ertragswert.grund) && !/[–;]/.test(mi.sachwert.grund), a.ertragswert.grund);
  /* Ebene C: welche Fälle ein drittes Verfahren tragen (nur gelistet, die eingefrorenen Kernwerte bleiben unberührt) */
  const zeilen = [];
  for (const [name, fall] of Object.entries(C.faelle || {})) {
    try {
      const cc = ZV.zweiVerfahren(compute(...mitSatz(klon(fall.argumente))));
      const z = cc.zwei_verfahren || {};
      zeilen.push(name + ': führend ' + (z.fuehrend || '–') + ', stützend ' + (z.stuetzend || 'keins') + (z.abweichung_pct != null ? ' (' + z.abweichung_pct + ' %)' : '')
        + (z.nicht_ausgewiesen && z.nicht_ausgewiesen.length ? ', nicht ausgewiesen: ' + z.nicht_ausgewiesen.join('+') : ''));
      const gezeigt = ['ertragswert', 'sachwert'].filter((k) => cc[k] && cc[k].available);
      pruefe('B', 'B-ZV', 'Ebene C ' + name + ': höchstens führend und stützend ausgewiesen', gezeigt.every((k) => k === z.fuehrend || k === z.stuetzend), gezeigt.join('+'));
    } catch (err) { pruefe('B', 'B-ZV', 'Ebene C ' + name, false, err.message); }
  }
  if (process.argv.includes('--zwei-verfahren')) console.log('  v6120 Ebene C · ' + zeilen.join('\n  v6120 Ebene C · '));
});

/* ══ v3343 · B70 · PROGNOSE ZUM ZIELBILD-JAHR (lib/mietanker.js, PotenzialService zielbildPrognose) ══
   Uhr fest auf 21.10.2026 -> Zieljahr 2030 = 4 Jahre. Mit eigener Mietsteigerung 2 %: Wohnmiete × 1,02^4.
   Formularvorgabe 3,0 %: Index der Nettokaltmieten (2020-2025). Ohne Massnahme altert die RND um 4 Jahre. */
fallB('B70', () => {
  if (!PSM || typeof PSM._zielbildPrognose !== 'function') return pruefe('B', 'B70', 'PotenzialService._zielbildPrognose geladen', false, psGrund || 'fehlt');
  const r = ccFall('demo'), basis = r && r._ertragswertEingabe;
  if (!basis) return pruefe('B', 'B70', 'Ertragswert-Eingabe demo', false, 'fehlt');
  const kB = ertragswert(Object.assign({}, basis.ein), basis.bodenwert);
  const zb = PSM._eineStufe(basis, {}, kB, Math.round(basis.ein.miete_markt_jahr * 1.1), 0, 0);
  const st = basis.stichtag ? Number(String(basis.stichtag).slice(0, 4)) : 2026;
  const pg = PSM._zielbildPrognose(basis, {}, kB, zb, { zielbild_jahr: st + 4, mietsteigerung_pct: 2 });
  wert('B', 'B70', 'Miete Zieljahr = Zielbild × 1,02^4', pg ? pg.miete_wohnen_jahr : null, Math.round(zb.miete_wohnen_jahr * Math.pow(1.02, 4)), 1);
  pruefe('B', 'B70', 'Rate eigen 2 %, Faktor 1,0824', !!pg && pg.rate_quelle === 'eigen' && Math.abs(pg.faktor - 1.0824) < 0.0001, pg && pg.rate_text);
  wert('B', 'B70', 'RND altert um 4 Jahre (ohne Maßnahme)', pg ? pg.rnd : null, Math.max(10, Math.round((zb.rnd - 4) * 10) / 10), 0.05);
  pruefe('B', 'B70', 'Prognose ohne Alterung > Zielbild heute (nur Mietentwicklung)', !!pg && pg.wert_ohne_alterung > zb.wert, pg && pg.wert_ohne_alterung + ' > ' + zb.wert);
  pruefe('B', 'B70', 'Satz nennt Prognose, Rate und „kein Verkehrswert", ohne Semikolon', !!pg && /Prognose zum Jahr/.test(pg.satz) && /kein Verkehrswert/.test(pg.satz) && !/;/.test(pg.satz), pg && pg.satz.slice(0, 120));
  const pI = PSM._zielbildPrognose(basis, {}, kB, zb, { zielbild_jahr: st + 4, mietsteigerung_pct: 3.0 });
  pruefe('B', 'B70', 'Formularvorgabe 3,0 % → Index der Nettokaltmieten 1,81 %', !!pI && pI.rate_quelle === 'nkm_index' && Math.abs(pI.rate_pct - 1.81) < 0.001, pI && pI.rate_text);
  const pO = PSM._zielbildPrognose(basis, {}, kB, zb, {});
  pruefe('B', 'B70', 'ohne Zielbild-Jahr keine Prognose, mit Grund', !!pO && pO.verfuegbar === false && /Zielbild-Jahr/.test(pO.grund));
  const zbM = Object.assign({}, zb, { mod_punkte_plus: 4 });
  Object.defineProperty(zbM, '_ein', { value: zb._ein, enumerable: false });
  const pM = PSM._zielbildPrognose(basis, {}, kB, zbM, { zielbild_jahr: st + 4, mietsteigerung_pct: 2 });
  wert('B', 'B70', 'mit Maßnahme bleibt die RND des Zielbilds', pM ? pM.rnd : null, zb.rnd, 0.05);
});

/* B71 · v3943 · OFFENBACH: ETW-LIEGENSCHAFTSZINS GESTAFFELT NACH WOHNUNGEN IM GEBAEUDE.
   IMB 2026 Stadt Offenbach, Kap. 9.3.2 (S. 53 f.): Wiederverkauf <= 10 WE 1,5 %, > 10 WE 2,2 %,
   Erstverkauf 2,6 %; ohne Wohnungszahl der ungestaffelte Satz des Jahrgangs 2025 (2,2 %).
   Am echten Register (Saatdateien) und an der echten Zweigwahl. */
let B71_REG = null, B71_GAA = null;
try { B71_REG = await lade('lib/ausschuss_register.js'); B71_GAA = await lade('lib/gutachterausschuss.js'); } catch (e) { B71_REG = null; }
fallB('B71', () => {
  if (!ZW || !B71_REG || !B71_GAA) return pruefe('B', 'B71', 'zweigwahl/Register geladen', false, 'fehlt');
  const deps = { finde: B71_REG.finde, lagenFuer: B71_REG.lagenFuer, abruf: (o) => B71_GAA.liegenschaftszinssatz(o) };
  const of = (o) => ZW.zinssatzFuerObjekt(deps, '06413000', { objart: 'etw', nutzung: 'vermietet', baujahr: 1975, restnutzungsdauer: 30, ...o }) || {};
  const r6 = of({ einheiten: 6 }), r10 = of({ einheiten: 10 }), r11 = of({ einheiten: 11 }), r0 = of({}), r1 = of({ einheiten: 1 });
  pruefe('B', 'B71', '6 WE → we_v_bis10we 1,5 % (Jahrgang 2026)', r6.zweig === 'we_v_bis10we' && r6.wert_pct === 1.5 && r6.berichtsjahr === 2026, r6.zweig + ' ' + r6.wert_pct);
  pruefe('B', 'B71', '10 WE (Grenze) → we_v_bis10we 1,5 %', r10.zweig === 'we_v_bis10we' && r10.wert_pct === 1.5, r10.zweig + ' ' + r10.wert_pct);
  pruefe('B', 'B71', '11 WE → we_v_ueber10we 2,2 % (Jahrgang 2026)', r11.zweig === 'we_v_ueber10we' && r11.wert_pct === 2.2 && r11.berichtsjahr === 2026, r11.zweig + ' ' + r11.wert_pct);
  pruefe('B', 'B71', 'ohne Wohnungszahl → ungestaffelter Satz we_v 2,2 % (2025), Rechenweg nennt die Staffel',
    r0.zweig === 'we_v' && r0.wert_pct === 2.2 && r0.berichtsjahr === 2025 && /Die Staffel braucht die Wohnungszahl/.test(r0.begruendung || ''), r0.zweig + ' ' + (r0.begruendung || '').slice(0, 80));
  pruefe('B', 'B71', 'ETW mit „1 Einheit" ist keine Angabe zum Gebäude → ungestaffelt', r1.zweig === 'we_v', r1.zweig);
  const rN = of({ einheiten: 6, baustatus: 'neubau' }), rE = of({ einheiten: 6, erstbezug: true }), rB = of({ einheiten: 6, baustatus: 'bestand' });
  pruefe('B', 'B71', 'als Neubau markiert → etw_erstverkauf 2,6 %', rN.zweig === 'etw_erstverkauf' && rN.wert_pct === 2.6, rN.zweig + ' ' + rN.wert_pct);
  pruefe('B', 'B71', 'Erstbezug nur aus dem Baujahr abgeleitet ist keine Markierung → kein Erstverkauf', rE.zweig === 'we_v_bis10we', rE.zweig);
  pruefe('B', 'B71', 'Bestand → kein Erstverkauf', rB.zweig === 'we_v_bis10we', rB.zweig);
  const r25 = of({ einheiten: 6, stichtag: '2025-06-30' });
  pruefe('B', 'B71', 'Stichtag 2025: Staffel erst ab Jahrgang 2026 → ungestaffelter Satz, mit Grund', r25.zweig === 'we_v' && /nach dem Wertermittlungsstichtag/.test(r25.begruendung || ''), r25.zweig);
  /* Gegenproben an der reinen Zweigwahl */
  const w = (z, o) => ZW.waehle(z, { objart: 'etw', ...o });
  const g1 = w(['we_v_bis10we', 'we_v_ueber10we'], {});
  /* v3945 · eigenes Feld wohnungen_im_gebaeude (Reiter Objekt „Wohnungen im Gebäude“, nur ETW) */
  const w8 = w(['we_v_bis10we', 'we_v_ueber10we'], { wohnungen_im_gebaeude: 8 }), w14 = w(['we_v_bis10we', 'we_v_ueber10we'], { wohnungen_im_gebaeude: 14 });
  pruefe('B', 'B71', 'eigenes Feld Wohnungen im Gebäude: 8 → bis10we, 14 → ueber10we', w8.zweig === 'we_v_bis10we' && w14.zweig === 'we_v_ueber10we', w8.zweig + ' / ' + w14.zweig);
  pruefe('B', 'B71', 'Gegenprobe: nur gestaffelte Sätze, keine Wohnungszahl → Rückfrage statt Raten', !g1.zweig && g1.rueckfrage === 'wohnungen_im_gebaeude' && g1.fehlt === 'wohnungen_geb', g1.rueckfrage + ' fehlt ' + g1.fehlt);   /* v3945 · ETW fragt nach dem eigenen Feld */
  const g2 = w(['we_v', 'etw_erstverkauf'], { einheiten: 6 });
  pruefe('B', 'B71', 'Gegenprobe: Erstverkaufssatz greift ohne Markierung nie', g2.zweig === 'we_v', g2.zweig);
  const g3 = w(['we_v'], { einheiten: 6 });
  pruefe('B', 'B71', 'Gegenprobe: Ausschuss ohne Staffel → we_v ohne Staffelhinweis', g3.zweig === 'we_v' && !/Staffel/.test(g3.begruendung), g3.begruendung);
  const d = ZW.dekodiere('mfh_bis6'), d2 = ZW.dekodiere('we_v_ueber10we');
  pruefe('B', 'B71', 'Gegenprobe: mfh_bis6 bleibt Objektart (v1820), we_v_ueber10we → art we_v ab 11 WE', d.art === 'mfh_bis6' && d.we_bis == null && d2.art === 'we_v' && d2.we_von === 11, d.art + ' / ' + d2.art + ' ' + d2.we_von);
  const m = ZW.waehle(['mfh_bis6', 'mfh_ueber6', 'mfh'], { objart: 'mfh', einheiten: 12 });
  pruefe('B', 'B71', 'Gegenprobe: MFH-Staffel über die Objektart unverändert (12 WE → mfh_ueber6)', m.zweig === 'mfh_ueber6', m.zweig);
});

/* B72 · v3943 · OFFENBACH GEBAEUDEFAKTOREN (IMB 2026, Kap. 9.4.1) - Anwendungsbeispiele S. 61 und S. 63.
   Tabelle nach Bodenrichtwert x Wohnflaeche (matrix_interp) und Anpassungsfaktor nach Baujahr x
   Grundstuecksflaeche (Korrekturart matrix_interp, multiplikativ, in beiden Richtungen interpoliert).
   Die Satzdatei liegt in register/ (in SAATDATEIEN) oder noch in register-vorgemerkt/; der Pruefer
   laedt sie dazu, wenn sie noch nicht in der Liste steht, und stellt das Register danach wieder her. */
let B72_SWF = null;
try { B72_SWF = await lade('lib/swf_modelle.js'); } catch (e) { B72_SWF = null; }
fallB('B72', () => {
  if (!B71_REG || !B71_GAA) return pruefe('B', 'B72', 'Register/Gutachterausschuss geladen', false, 'fehlt');
  const DATEI = 'vgf-he-offenbach-imb-2026.json';
  const imReg = path.join(SRC, 'lib/register', DATEI), vorg = path.join(SRC, 'lib/register-vorgemerkt', DATEI);
  const pfad = fs.existsSync(imReg) ? imReg : (fs.existsSync(vorg) ? vorg : null);
  if (!pfad) return pruefe('B', 'B72', 'Satzdatei ' + DATEI + ' vorhanden', false, 'fehlt');
  const saetze = JSON.parse(fs.readFileSync(pfad, 'utf8'));
  const inListe = B71_REG.SAATDATEIEN.includes(DATEI);
  const vf = (o) => B71_GAA.vergleichsfaktor({ ags: '06413000', ...o }) || {};
  const efh = { objektart: 'EFH', brw: 690, wohnflaeche: 120, flaeche: 700, baujahr_modifiziert: 1982, baujahr: 1982, rnd: 36 };
  const rh = { objektart: 'RH', brw: 785, wohnflaeche: 120, flaeche: 400, baujahr_modifiziert: 1975, baujahr: 1975, rnd: 29 };
  /* Gegenprobe vorher: ohne die Datei rechnet Offenbach mit den Landes-Vergleichsfaktoren (Stufe B) */
  if (!inListe) {
    const v0 = vf(efh);
    pruefe('B', 'B72', 'Gegenprobe ohne IMB-Satz: Landes-Vergleichsfaktor Hessen (Stufe B), nicht 5.158', v0.stufe === 'B' && v0.wert !== 5158, v0.stufe + ' ' + v0.wert);
    B71_REG.ladeSaat([...B71_REG.SAATDATEIEN, pfad.split(path.sep).join('/')]);   /* leseSaatdateien erkennt einen Pfad am Schraegstrich */
  }
  try {
    const e = vf(efh), r = vf(rh);
    pruefe('B', 'B72', 'EFH S. 61: 4.732 × 1,09 = 5.158 €/m² (Stufe A, IMB)', e.verfuegbar && e.wert === 5158 && e.stufe === 'A'
      && (e.korrekturen || []).some((k) => k.wert === 1.09 && k.wirkung === 'multiplikativ') && /Tabellenwert 4732/.test(e.rechenweg || ''), e.wert + ' ' + (e.rechenweg || e.hinweis || '').slice(0, 90));
    pruefe('B', 'B72', 'RH/DHH S. 63: 4.152 × 0,95 = 3.944 €/m² (Stufe A, IMB)', r.verfuegbar && r.wert === 3944 && r.stufe === 'A', r.wert + ' ' + r.stufe);
    const d = vf({ ...rh, objektart: 'DHH' });
    pruefe('B', 'B72', 'DHH fällt auf denselben Satz (keine Unterscheidung im Bericht)', d.wert === 3944, d.wert);
    for (const s of saetze) {
      const bsp = (s.belege || []).find((b) => b && b.erwartet);
      const z = vf({ objektart: s.zweig === 'ezfh' ? 'EFH' : 'RH', rnd: 30, ...bsp.eingabe });
      pruefe('B', 'B72', 'Satz ' + s.zweig + ': Beispiel aus dem Satz selbst (' + bsp.fundstelle + ') = ' + bsp.erwartet.wert, z.wert === bsp.erwartet.wert, z.wert);
    }
    const oB = vf({ ...efh, baujahr_modifiziert: null }), aB = vf({ ...efh, baujahr_modifiziert: 1990 }), aF = vf({ ...efh, flaeche: 300 }), aR = vf({ ...efh, brw: 900 }), aN = vf({ ...efh, rnd: 12 });
    pruefe('B', 'B72', 'ohne fiktives Baujahr: kein Wert, Merkmal fehlt', !oB.verfuegbar && oB.grund === 'merkmal_fehlt', oB.grund);
    pruefe('B', 'B72', 'Baujahr 1990 (Tabelle bis 1985): kein Wert, keine Extrapolation', !aB.verfuegbar && aB.grund === 'korrektur_nicht_anwendbar', aB.grund);
    pruefe('B', 'B72', 'Grundstück 300 m² (Tabelle ab 350): kein Wert, kein Randwert', !aF.verfuegbar && aF.grund === 'korrektur_nicht_anwendbar', aF.grund);
    pruefe('B', 'B72', 'Bodenrichtwert 900 (Tabelle bis 825): kein Wert', !aR.verfuegbar && aR.grund === 'ausserhalb_der_tabelle', aR.grund);
    pruefe('B', 'B72', 'Restnutzungsdauer 12 (Auswertung > 15): kein Wert', !aN.verfuegbar && aN.grund === 'ausserhalb_des_anwendungsbereichs', aN.grund);
    /* Gegenprobe am Auswerter: ohne die Anpassung kaeme der blanke Tabellenwert 4.732 heraus - die neue
       Korrekturart traegt das Ergebnis; mit einer Baujahrsklasse statt Interpolation waere es 1,07 statt 1,09. */
    if (B72_SWF) {
      const f = saetze.find((x) => x.zweig === 'ezfh');
      const ein = { brw: 690, wohnflaeche: 120, flaeche: 700, baujahr_modifiziert: 1982, rnd: 36 };
      const ohne = B72_SWF.auswerten({ ...f.formel, kennzahl: 'vergleichsfaktor', korrekturen: [] }, ein);
      const mit = B72_SWF.auswerten({ ...f.formel, kennzahl: 'vergleichsfaktor', korrekturen: f.korrekturen }, ein);
      pruefe('B', 'B72', 'Gegenprobe Auswerter: ohne Anpassung 4.732, mit Anpassung 5.158', ohne.wert === 4732 && mit.wert === 5158, ohne.wert + ' / ' + mit.wert);
    }
  } finally {
    if (!inListe) B71_REG.ladeSaat();
  }
});

/* B73 · v5880 · FRANKFURT: LIEGENSCHAFTSZINS NACH WOHNLAGE (Befund 4 Testreihe B, 03.12.2026).
   IMB 2026 Stadt Frankfurt am Main, Kap. 3.8.3: MFH reine Wohnnutzung je Lage sehr gut 2,8 / gehoben 3,0 /
   mittel 2,9 / einfach bis sehr einfach 4,3 %. Die Kette: Feld Wohnlage (vgf_wohnlage) -> Mapper lage ->
   ref.lage -> Zweigwahl. Ohne Lage Rueckfrage, nie eine geratene Stufe. */
fallB('B73', () => {
  if (!ZW || !B71_REG || !B71_GAA) return pruefe('B', 'B73', 'zweigwahl/Register geladen', false, 'fehlt');
  const deps = { finde: B71_REG.finde, lagenFuer: B71_REG.lagenFuer, abruf: (o) => B71_GAA.liegenschaftszinssatz(o) };
  const ff = (o) => ZW.zinssatzFuerObjekt(deps, '06412000', { objart: 'mfh', nutzung: 'vermietet', baujahr: 1965, einheiten: 8, restnutzungsdauer: 30, ...o }) || {};
  const r0 = ff({});
  pruefe('B', 'B73', 'ohne Wohnlage: Rueckfrage lage mit vier Stufen', !r0.zweig && r0.rueckfrage === 'lage'
    && ['sehr_gut', 'gehoben', 'mittel', 'einfach'].every((x) => (r0.auswahl || []).includes(x)), r0.rueckfrage + ' ' + JSON.stringify(r0.auswahl));
  const soll = { sehr_gut: 2.8, gehoben: 3.0, mittel: 2.9, einfach: 4.3 };
  for (const k of Object.keys(soll)) {
    const r = ff({ lage: k });
    pruefe('B', 'B73', 'Wohnlage ' + k + ' -> mfh_lage_' + k + ' ' + soll[k] + ' %', r.zweig === 'mfh_lage_' + k && r.wert_pct === soll[k], r.zweig + ' ' + r.wert_pct);
  }
  const rL = ff({ lage: 'sehr gut' });
  pruefe('B', 'B73', 'lesbare Schreibweise „sehr gut“ trifft sehr_gut', rL.zweig === 'mfh_lage_sehr_gut', rL.zweig);
  const rQ = ff({ lage: 'Seesicht' });
  pruefe('B', 'B73', 'Gegenprobe: unbekannte Lage -> Rueckfrage, keine geratene Stufe', !rQ.zweig && rQ.rueckfrage === 'lage', rQ.rueckfrage);
  const mp = DPM.reportInput({ data: { objart: 'MFH', plz: '60316', ort: 'Frankfurt am Main', wfl: 600, vgf_wohnlage: 'mittel' } });
  pruefe('B', 'B73', 'Mapper: Feld Wohnlage (vgf_wohnlage) kommt als lage an', mp.lage === 'mittel' && mp.vgf_wohnlage === 'mittel', mp.lage);
  const mp0 = DPM.reportInput({ data: { objart: 'MFH', plz: '60316', wfl: 600 } });
  pruefe('B', 'B73', 'Mapper: ohne Feld keine Lage (null, kein Leerstring)', mp0.lage === null, String(mp0.lage));
});

/* B74 · v5910 · FRANKFURTER MIETSPIEGEL 2026, LAGE 1 BIS 10 JE ADRESSE (lib/mietspiegel/lage.js, Marcel 03.12.2026)
   Maßstab: Mietspiegel 2026 S. 11 (Tabelle 1), S. 13 und 22 (Zuschläge), Lage-Verzeichnis der Stadt (WFS Wohnlagen 2026,
   dl-de/by-2-0, Stand 15.06.2026, Abgleich mit dem PDF-Verzeichnis 92.887 von 92.887 Zeilen gleich).
   Am echten Kern: Kontext (lageKontext) → vergleichsmieteWohnung. Ohne Lage kein Mittelwert, sondern der Hinweis. */
let B74_L = null;
let B74_MA = null, B74_MW = null;
try { B74_L = await lade('lib/mietspiegel/lage.js'); B74_MA = await lade('lib/mietanker.js'); B74_MW = await lade('lib/mietspiegel/werte.js'); } catch (e) { B74_L = null; }
fallB('B74', () => {
  if (!B74_L) return pruefe('B', 'B74', 'lib/mietspiegel/lage.js geladen', false, 'fehlt');
  const MA = B74_MA, MW = B74_MW;
  const w = MW.werteFuer('06412000');
  if (!w) return pruefe('B', 'B74', 'Wertedatei Frankfurt 06412000 vorhanden', false, 'fehlt');
  const k = (ref) => Object.assign({ ags: '06412000', werte: w, baujahr: 1960, objektart: 'mfh' }, B74_L.lageKontext(w, '06412000', ref));
  /* 1 · Verzeichnis: Treffer nur an der Adresse, Zusatz zählt */
  const a = (x) => B74_L.lageAusAdresse('06412000', x).lage;
  pruefe('B', 'B74', 'Verzeichnis: Ackermannstraße 2 = Lage 3, 2a = Lage 2 (Zusatz zählt)', a('Ackermannstraße 2') === '3' && a('Ackermannstraße 2a') === '2', a('Ackermannstraße 2') + '/' + a('Ackermannstraße 2a'));
  pruefe('B', 'B74', 'Verzeichnis: „Berger Str. 100“ = „Berger Straße 100, 60316 Frankfurt am Main“ = Lage 5', a('Berger Str. 100') === '5' && a('Berger Straße 100, 60316 Frankfurt am Main') === '5', a('Berger Str. 100'));
  pruefe('B', 'B74', 'Gegenprobe: unbekannter Zusatz 2b und erfundene Straße → keine Lage, kein Raten', a('Ackermannstraße 2 b') === null && a('Erfundene Straße 1') === null, a('Ackermannstraße 2 b') + '/' + a('Erfundene Straße 1'));
  /* 2 · mit Lage aus der Adresse: 70 m² Bj 1960 = 9,02 + 1,49 (Lage 5) = 10,51 €/m² */
  const v5 = MA.vergleichsmieteWohnung(k({ address: 'Berger Straße 100, 60316 Frankfurt am Main' }), 70);
  pruefe('B', 'B74', 'Adresse → Lage 5: 9,02 + 1,49 = 10,51 €/m², Herkunft nennt Verzeichnis und Lizenzvermerk', v5 && v5.mittel === 10.51 && /Lage 5 laut Lage-Verzeichnis/.test(v5.herkunft) && /dl|Namensnennung/.test(v5.herkunft), v5 && (v5.mittel + ' ' + v5.herkunft.slice(-140)));
  /* 3 · eigene Angabe geht vor: Lage 9 = 9,02 + 4,68 = 13,70 */
  const v9 = MA.vergleichsmieteWohnung(k({ address: 'Berger Straße 100', mietspiegel_lage: '9' }), 70);
  pruefe('B', 'B74', 'eigene Angabe Lage 9 schlägt das Verzeichnis: 13,70 €/m², „eigene Angabe“', v9 && v9.mittel === 13.7 && /eigene Angabe/.test(v9.herkunft), v9 && v9.mittel);
  /* 4 · ohne Lage: kein Wert, Hinweis ohne Gedankenstrich und Semikolon */
  const k0 = k({ address: null });
  const v0 = MA.vergleichsmieteWohnung(k0, 70), h0 = MA.mietspiegelLageHinweis(k0);
  pruefe('B', 'B74', 'ohne Adresse und Angabe: kein Mittelwert, Hinweis „Lage fehlt“', v0 === null && /^Lage fehlt\./.test(h0 || '') && !/[–;]/.test(h0 || ''), String(h0).slice(0, 80));
  /* 5 · Wohnlage des Ausschusses (ref.lage, Zins) geht NICHT in den Mietspiegel (Stadt S. 9: Kategorien nicht wertend) */
  const kG = k({ address: null, lage: 'sehr_gut' });
  pruefe('B', 'B74', 'Gegenprobe: Wohnlage des Ausschusses wird nicht zur Lage-Kategorie', kG.lage === null && MA.vergleichsmieteWohnung(kG, 70) === null, String(kG.lage));
  /* 6 · Mapper: Feld ms_lage → mietspiegel_lage, getrennt von vgf_wohnlage */
  const mp = DPM.reportInput({ data: { objart: 'MFH', plz: '60316', ort: 'Frankfurt am Main', str: 'Berger Straße', hnr: '100', wfl: 600, ms_lage: '7', vgf_wohnlage: 'mittel' } });
  pruefe('B', 'B74', 'Mapper: ms_lage kommt als mietspiegel_lage an, Wohnlage bleibt lage', mp.mietspiegel_lage === '7' && mp.lage === 'mittel', mp.mietspiegel_lage + '/' + mp.lage);
  /* 7 · Route: Auswahl bietet Lage 1 bis 10 ohne Beträge an, lage_noetig */
  const s = MW.mietspiegelMitWerten({ ags: '06412000' }, {});
  pruefe('B', 'B74', 'Route: Auswahl Lage 1 bis 10, lage_noetig, keine Beträge', s.auswahl && s.auswahl.lage_noetig === true && s.auswahl.lage.length === 10
    && s.auswahl.lage[9].label === 'Lage 10' && !JSON.stringify(s.auswahl).includes('5.32'), s.auswahl && s.auswahl.lage.length);
});

/* ══ gemarkung-1 · 07.12.2026 · VERGLEICHSFAKTOR JE GEMARKUNG (Marcel „1 ja“) ══════════════════════════
   B75  NI GAG Northeim RH (Lagezone je Gemarkung, Blatt 25): Gemarkung Northeim 036160 → LAGE 01, Normobjekt
        mod. Bj 1980 = 1.860 €/m² (Tabbjmolage, Zeile LAGE 01); Gemarkung Hammenstedt → LAGE 02 (1.730 €/m²).
        Gegenproben: ohne Gemarkung kein Wert (gemarkung_noetig, mit Feld „Gemarkung“), fremde Gemarkung (Goslar)
        kein Wert, Oldenrode (Kalefeld, zweimal im Kreis) kein Wert, Nummer schlägt Namen.
   B76  ST Großstadtrandlage: Hohe Börde, Gemarkung Irxleben → Blatt Magdeburg/GRL (= Barleben-Satz), jede
        andere Gemarkung → Blatt des Kreises (Regel S. 4), ohne Gemarkung kein Wert; Wolfsburg-Rand (Oebisfelde).
   B77  NI EFH Lage je Ortsteil: Northeim (1) 1,2694 nur für die Gemarkung Northeim, (2) 1,0784 für die übrigen;
        Bovenden/Eddigehausen → Modell Stadt Göttingen. Bericht: Rechenweg und Hinweis nennen die Gemarkung. */
fallB('B75', () => {
  if (!B71_GAA) return pruefe('B', 'B75', 'gutachterausschuss.js geladen', false, 'fehlt');
  const vf = (x) => B71_GAA.vergleichsfaktor({ objektart: 'Reihenhaus', brw: 60, flaeche: 400, wohnflaeche: 120, baujahr: 1980, baujahr_modifiziert: 1980, unterkellerung_pct: 100, ...x });
  const a = vf({ ags: '03155011', gemarkung: 'Northeim', gemarkungsnr: '036160', gemarkung_herkunft: 'aus der Bodenrichtwertabfrage (BORIS)' });
  pruefe('B', 'B75', 'Northeim, Gemarkung Northeim 036160 → LAGE 01, Normobjekt 1.860 €/m²', a.verfuegbar && a.wert === 1860 && a.gemarkung_wahl && a.gemarkung_wahl.klasse === 'LAGE 01', a.wert + ' ' + (a.gemarkung_wahl || {}).klasse);
  pruefe('B', 'B75', 'Rechenweg nennt Gemarkung, Herkunft und Klasse', /^Gemarkung Northeim \(036160\) \(aus der Bodenrichtwertabfrage \(BORIS\)\) → LAGE 01/.test(a.rechenweg || ''), String(a.rechenweg).slice(0, 90));
  const b = vf({ ags: '03155011', gemarkung: 'Hammenstedt', gemarkungsnr: '036151' });
  pruefe('B', 'B75', 'Northeim, Gemarkung Hammenstedt → LAGE 02, 1.730 €/m² (Tabbjmolage, Zeile LAGE 02)', b.verfuegbar && b.wert === 1730 && b.gemarkung_wahl.klasse === 'LAGE 02', b.wert + ' ' + (b.gemarkung_wahl || {}).klasse);
  const c = vf({ ags: '03155011' });
  pruefe('B', 'B75', 'Gegenprobe: ohne Gemarkung kein Wert, Feld „Gemarkung“ als fehlendes Merkmal, Weg zum Ausschuss', !c.verfuegbar && c.grund === 'gemarkung_noetig' && c.fehlende_merkmale && c.fehlende_merkmale[0].feld === 'gemarkung' && /Blatt 25/.test(c.hinweis), c.grund);
  const d = vf({ ags: '03155011', gemarkung: 'Goslar', gemarkungsnr: '036271' });
  pruefe('B', 'B75', 'Gegenprobe: falsche Gemarkung (Goslar) → kein Wert', !d.verfuegbar && d.grund === 'gemarkung_ohne_zuordnung', d.grund);
  const e = vf({ ags: '03155006', gemarkung: 'Oldenrode', gemarkungsnr: '036342' });
  pruefe('B', 'B75', 'Gegenprobe: Oldenrode (Kalefeld) → kein Wert, Zweifel benannt', !e.verfuegbar && /zweimal/.test(e.hinweis || ''), e.grund);
  const f = vf({ ags: '03155011', gemarkung: 'Northeim', gemarkungsnr: '036151' });
  pruefe('B', 'B75', 'Nummer schlägt Namen: „Northeim“ mit der Nummer von Hammenstedt → LAGE 02', f.verfuegbar && f.gemarkung_wahl.klasse === 'LAGE 02', (f.gemarkung_wahl || {}).klasse);
  const g = B71_GAA.vergleichsfaktor({ ags: '03155011', objektart: 'Eigentumswohnung', wohnflaeche: 70, baujahr: 1980, baujahr_modifiziert: 1980, brw: 60 });
  pruefe('B', 'B75', 'ETW in derselben Gemeinde fragt nicht nach der Gemarkung', g.grund !== 'gemarkung_noetig', g.grund || 'Wert');
});
fallB('B76', () => {
  if (!B71_GAA) return pruefe('B', 'B76', 'gutachterausschuss.js geladen', false, 'fehlt');
  const e = { objektart: 'Einfamilienhaus', baujahr: 1995, brw: 100, flaeche: 600, wohnflaeche: 140, standardstufe: 3, unterkellerung_pct: 100 };
  const grl = B71_GAA.vergleichsfaktor({ ...e, ags: '15083298', gemarkung: 'Irxleben' });
  const bar = B71_GAA.vergleichsfaktor({ ...e, ags: '15083040' });
  pruefe('B', 'B76', 'Hohe Börde, Irxleben (GRL) = Blatt Magdeburg/GRL wie Barleben', grl.verfuegbar && bar.verfuegbar && grl.wert === bar.wert && /Großstadtrandlage/.test(grl.gemarkung_wahl.klasse), grl.wert + '/' + bar.wert);
  const rest = B71_GAA.vergleichsfaktor({ ...e, ags: '15083298', gemarkung: 'Groß Santersleben' });
  const kreis = B71_GAA.vergleichsfaktor({ ...e, ags: '15083' });
  pruefe('B', 'B76', 'Hohe Börde, Groß Santersleben → Blatt des Kreises Börde (Regel S. 4)', rest.verfuegbar && kreis.verfuegbar && rest.wert === kreis.wert && /ohne Großstadtrandlage/.test(rest.gemarkung_wahl.klasse), rest.wert + '/' + kreis.wert);
  pruefe('B', 'B76', 'GRL und Rest liegen auseinander (Wahl ist kein Kleinkram)', grl.wert !== rest.wert, grl.wert + ' ≠ ' + rest.wert);
  const ohne = B71_GAA.vergleichsfaktor({ ...e, ags: '15083298' });
  pruefe('B', 'B76', 'Gegenprobe: ohne Gemarkung kein Wert (auch nicht das Kreisblatt)', !ohne.verfuegbar && ohne.grund === 'gemarkung_noetig', ohne.grund);
  const wob = B71_GAA.vergleichsfaktor({ ...e, ags: '15083411', gemarkung: 'Oebisfelde' });
  pruefe('B', 'B76', 'Oebisfelde (GRL Wolfsburg, gemeinsam mit Magdeburg ausgewertet) → Blatt Magdeburg/GRL', wob.verfuegbar && wob.wert === bar.wert && /Wolfsburg/.test(wob.gemarkung_wahl.klasse), wob.wert);
});
fallB('B77', () => {
  if (!B71_GAA) return pruefe('B', 'B77', 'gutachterausschuss.js geladen', false, 'fehlt');
  const e = { objektart: 'Einfamilienhaus', baujahr: 1980, baujahr_modifiziert: 1980, brw: 60, flaeche: 600, wohnflaeche: 150 };
  const k = B71_GAA.vergleichsfaktor({ ...e, ags: '03155011', gemarkung: 'Northeim', gemarkungsnr: '036160' });
  const o = B71_GAA.vergleichsfaktor({ ...e, ags: '03155011', gemarkung: 'Hammenstedt', gemarkungsnr: '036151' });
  const q = k.verfuegbar && o.verfuegbar ? Math.round(k.wert / o.wert * 10000) / 10000 : null;
  pruefe('B', 'B77', 'EFH Northeim: Kernort/Ortsteil = 1,2694/1,0784 (Lagekoeffizient UK LAGE)', q != null && Math.abs(q - 1.2694 / 1.0784) < 0.002, k.wert + '/' + o.wert);
  const bj = B71_GAA.vergleichsfaktor({ ...e, baujahr: 1930, rnd: 21, brw: 30, ags: '03155011' });
  pruefe('B', 'B77', 'Baujahr bis 1949 hängt nicht an der Gemarkung (eigenes Modell ohne Lage)', bj.grund !== 'gemarkung_noetig', bj.grund || 'Wert ' + bj.wert);
  const bo = B71_GAA.vergleichsfaktor({ objektart: 'Einfamilienhaus', ags: '03159007', gemarkung: 'Eddigehausen', brw: 200, flaeche: 600, wohnflaeche: 140, baujahr: 1980 });
  pruefe('B', 'B77', 'Bovenden/Eddigehausen → Modell Stadt Göttingen', bo.gemarkung_wahl && /Stadt Göttingen/.test(bo.gemarkung_wahl.klasse), (bo.gemarkung_wahl || {}).klasse);
});

/* gemarkung-1 Stufe 3 · B78  NI WGFZ je Bodenrichtwertzone: Wert nur, wenn die Zone (BORIS-NI listeUmrechnungstabelle)
   die Tabelle traegt. Anwendungsbeispiele der Tabellendateien: Braunschweig 0012002 150 × 1,06 (WGFZ 1,0 → 1,2) = 159,
   Hannover 0430008 (auf WGFZ 1,5 normiert) 500 × 1,04 = 520, Goettingen 0590120 150 × 1,17 = rd. 176. Gegenproben: Zone
   ohne Tabelle, Zone unbekannt, fremde Tabellen-ID → kein amtlicher Wert (Sperre mit Weg). */
let B78_W = null;
try { B78_W = await lade('lib/umrechnung_wgfz.js'); } catch (e) { B78_W = null; }
fallB('B78', () => {
  if (!B78_W) return pruefe('B', 'B78', 'umrechnung_wgfz.js geladen', false, 'fehlt');
  const w = (x) => B78_W.wgfzAnpassung({ objektart: 'mfh', ...x });
  const bs = w({ ags: '03101000', brw_eur_qm: 150, wgfz_zone: 1.0, wgfz_objekt: 1.2, tabellen_id: ['DENIBR0126UW2002', 'DENIBR0126UD2002'], zone_text: 'BORIS-NI Nr. 00100007' });
  pruefe('B', 'B78', 'Braunschweig, Zone mit Tabelle 0012002: 150 × 1,06 = 159 €/m² (Beispiel der Tabellendatei)', bs.verfuegbar && bs.bodenwert_eur_qm === 159 && bs.faktor === 1.06, bs.bodenwert_eur_qm);
  pruefe('B', 'B78', 'Hinweis nennt Zone und Tabelle', /^Gewählt über die Bodenrichtwertzone BORIS-NI Nr\. 00100007: sie führt in BORIS-NI die Umrechnungstabelle 0012002/.test(bs.hinweis || ''), String(bs.hinweis).slice(0, 80));
  const h = w({ ags: '03241001', brw_eur_qm: 500, wgfz_zone: 1.5, wgfz_objekt: 1.7, tabellen_id: ['DENIBR4326UW0008'] });
  pruefe('B', 'B78', 'Hannover 0430008 (normiert auf WGFZ 1,5): 500 × 1,04 = 520 €/m²', h.verfuegbar && h.bodenwert_eur_qm === 520, h.bodenwert_eur_qm);
  const g = w({ ags: '03159016', brw_eur_qm: 150, wgfz_zone: 1.0, wgfz_objekt: 1.4, tabellen_id: ['DENIBR5526UW0120'] });
  pruefe('B', 'B78', 'Göttingen 0590120: 150 × 1,17 = rd. 176 €/m² (Tabelle neu gelesen, Ernte-Vormerkung war verschoben)', g.verfuegbar && Math.abs(g.bodenwert_eur_qm - 175.5) < 0.6, g.bodenwert_eur_qm);
  const ohne = w({ ags: '03101000', brw_eur_qm: 150, wgfz_zone: 1.0, wgfz_objekt: 1.2, tabellen_id: [] });
  pruefe('B', 'B78', 'Gegenprobe: Zone ohne Tabelle → Sperre mit Weg, kein Wert', !ohne.verfuegbar && ohne.grund === 'sperre' && /Zonenabhängig/.test(ohne.hinweis || ''), ohne.grund);
  const unb = w({ ags: '03101000', brw_eur_qm: 150, wgfz_zone: 1.0, wgfz_objekt: 1.2 });
  pruefe('B', 'B78', 'Gegenprobe: Zone unbekannt → kein Wert', !unb.verfuegbar && unb.grund === 'sperre', unb.grund);
  const fremd = w({ ags: '03101000', brw_eur_qm: 150, wgfz_zone: 1.0, wgfz_objekt: 1.2, tabellen_id: ['DENIBR4326UW0009'] });
  pruefe('B', 'B78', 'Gegenprobe: Tabelle einer anderen Gemeinde → kein Wert', !fremd.verfuegbar, fremd.grund);
  const lz = w({ ags: '03241008', brw_eur_qm: 300, wgfz_zone: 1.0, wgfz_objekt: 1.2, tabellen_id: ['DENIBR4326UW0099'] });
  pruefe('B', 'B78', 'Isernhagen, Zone mit 0430099 (Tabelle nicht lesbar) → kein Wert', !lz.verfuegbar, lz.grund);
});

/* ══ v6610 flurstueck-1 · B79 · HINTERLAND IM BODENWERT ══════════════════════════════════════════════════
   Pruefobjekt 2026-001 (CLAUDE.md): 950 × 90 + 828 × 5, −10 % Lärm, × 50 % MEA = 40.338 € (bleibt).
   NEU: die WGFZ-Umrechnung trifft nur das Bauland - 828 m² Hinterland zu 5 €/m² sind kein Bodenrichtwert.
   Und der nicht rentierliche Anteil wird so abgezogen, wie er nach Anpassung im Bodenwert steht. */
fallB('B79', () => {
  const auf = (x) => ({ verfuegbar: true, quelle_art: 'eigene Angabe', bauland_qm: 950, gruen_qm: 828, bodenwert_eur_qm: 90, gruen_eur_qm: 5,
    faktor: 1, koeffizient_angewandt: false, rentierlich: false, wert_bauland_eur: 85500, wert_gruen_eur: 4140, wert_eur: 89640, hinweis: 'h', ...x });
  const a = bodenwert({ flaeche_qm: 950, brw_sqm: 90, groessenanpassung: auf(), anpassung_pct: -10, anpassung_grund: 'Lärm', ist_wohnung: true, mea_pct: 50 });
  pruefe('B', 'B79', 'Prüfobjekt 2026-001: 950 × 90 + 828 × 5, −10 %, × 50 % = 40.338 € (unverändert)', a.wert === 40338, a.wert);
  pruefe('B', 'B79', 'rentierlich = (89.640 − 4.140) × 0,9 × 0,5 = 38.475 € (Hinterland nach Anpassung abgezogen)', a.wert_rentierlich === 38475, a.wert_rentierlich);
  const g = bodenwert({ flaeche_qm: 950, brw_sqm: 90, groessenanpassung: auf(), gfz_koeff: 1.12, gfz_detail: 'WGFZ 1,4 statt 1,2' });
  pruefe('B', 'B79', 'WGFZ × 1,12 nur aufs Bauland: 85.500 × 1,12 + 4.140 = 99.900 €', g.wert === 99900, g.wert);
  pruefe('B', 'B79', 'GFZ-Schritt sagt, dass die zusätzliche Fläche nicht umgerechnet ist', g.schritte.some((s) => s.pos === 'GFZ-Umrechnung' && /nur Bauland/.test(s.detail)), '');
  pruefe('B', 'B79', 'Gegenprobe: ohne Hinterland × 1,12 auf alles (85.500 × 1,12 = 95.760 €)', bodenwert({ flaeche_qm: 950, brw_sqm: 90, gfz_koeff: 1.12 }).wert === 95760, '');
  pruefe('B', 'B79', 'rentierlich mit WGFZ: 99.900 − 4.140 = 95.760 €', g.wert_rentierlich === 95760, g.wert_rentierlich);
  const r = bodenwert({ flaeche_qm: 950, brw_sqm: 90, groessenanpassung: auf({ rentierlich: true }), gfz_koeff: 1.12 });
  pruefe('B', 'B79', 'Hinterland rentierlich: ganzer Bodenwert wird verzinst', r.wert_rentierlich === r.wert, r.wert_rentierlich + '/' + r.wert);
});

/* ══ v6670 hinterland-1 · B80 · HINTERLAND AUSSERHALB DER MARKTANPASSUNG, ART DER ZUSATZFLAECHE ═══════════════════
   § 41 ImmoWertV: Wert der Teilflaeche „in der Regel als besonderes objektspezifisches Grundstuecksmerkmal“;
   § 35 Abs. 3/4: boG nach der Marktanpassung; ImmoWertA zu § 39 (Hessen 21.02.2024, S. 37): der Sachwertfaktor
   „darf nur auf solche Wertanteile … angewandt werden, die auch der Ermittlung des Sachwertfaktors … zugrunde lagen“.
   Pruefobjekt 2026-001 (ETW, kein Sachwertfaktor): Bodenwert 40.338 €, rentierlich 38.475 € - unveraendert.
   Zusatzflaeche im Bodenwert nach Anpassung und MEA: 828 × 5 × 0,9 × 0,5 = 1.863 €. */
{
  const UN = await lade('lib/umrechnung_nrw.js');
  const auf = (x) => UN.manuelleAufteilung({ flaeche_qm: 950, hinterland_qm: 828, hinterland_eur_qm: 5, brw_eur_qm: 90, ags: '05770024', ...x });
  fallB('B80', () => {
    /* Altbestand: nie still umwerten */
    pruefe('B', 'B80', 'Altbestand rentierlich leer → Garten, nicht verzinst (wie vorher)', auf({}).art === 'garten' && auf({}).rentierlich === false, auf({}).art);
    pruefe('B', 'B80', 'Altbestand rentierlich true → verpachtet, verzinst (wie vorher)', auf({ rentierlich: true }).art === 'verpachtet' && auf({ rentierlich: true }).rentierlich === true, auf({ rentierlich: true }).art);
    pruefe('B', 'B80', 'Art teilflaeche → nicht verzinst (§ 41 ImmoWertV, BMF-Anleitung Anhang II)', auf({ art: 'teilflaeche' }).rentierlich === false, '');
    pruefe('B', 'B80', 'Art schlägt den alten Haken (verpachtet trotz rentierlich leer)', auf({ art: 'verpachtet' }).rentierlich === true, '');
    /* Herkunft nur, solange der Betrag der übernommene ist */
    pruefe('B', 'B80', 'Herkunft Näherung bei gleichem Betrag → gekennzeichnet', auf({ herkunft: 'naeherung|N|27.5|20|5|2026-12-08' }).wertansatz_herkunft === 'naeherung', '');
    pruefe('B', 'B80', 'Gegenprobe: Betrag danach geändert → eigene Angabe', auf({ hinterland_eur_qm: 6, herkunft: 'naeherung|N|27.5|20|5|2026-12-08' }).wertansatz_herkunft === 'eigen', '');
    const bwE = bodenwert({ flaeche_qm: 950, brw_sqm: 90, groessenanpassung: auf({}), anpassung_pct: -10, anpassung_grund: 'Lärm', ist_wohnung: true, mea_pct: 50 });
    pruefe('B', 'B80', 'Prüfobjekt 2026-001 Bodenwert 40.338 € (unverändert)', bwE.wert === 40338, bwE.wert);
    pruefe('B', 'B80', 'Prüfobjekt 2026-001 rentierlich 38.475 € (unverändert)', bwE.wert_rentierlich === 38475, bwE.wert_rentierlich);
    pruefe('B', 'B80', 'Zusatzfläche im Bodenwert 828 × 5 × 0,9 × 0,5 = 1.863 €', bwE.wert_zusatzflaeche === 1863, bwE.wert_zusatzflaeche);
    /* Haus mit Sachwertfaktor: Hinterland nach dem Faktor */
    const bwH = bodenwert({ flaeche_qm: 700, brw_sqm: 150, groessenanpassung: UN.manuelleAufteilung({ flaeche_qm: 700, hinterland_qm: 928, hinterland_eur_qm: 30, brw_eur_qm: 150 }) });
    pruefe('B', 'B80', 'Haus: Bodenwert 700 × 150 + 928 × 30 = 132.840 €, Zusatzfläche 27.840 €', bwH.wert === 132840 && bwH.wert_zusatzflaeche === 27840, bwH.wert + '/' + bwH.wert_zusatzflaeche);
    const ein = { nhk_typ: '1.01', bgf_direkt: 200, standardstufe: 3, baupreisindex: 1.91, gnd_jahre: 80, rnd_jahre: 40 };
    const sOhne = sachwert(ein, { vollstaendig: true, wert: 105000 }, { wert: 1.2 });
    const sMit = sachwert(ein, bwH, { wert: 1.2 });
    const geb = sOhne.vorlaeufiger_sachwert_eur - 105000;
    pruefe('B', 'B80', 'vorläufiger Sachwert ohne Zusatzfläche (Gebäude + 105.000 €)', sMit.vorlaeufiger_sachwert_eur === sOhne.vorlaeufiger_sachwert_eur, sMit.vorlaeufiger_sachwert_eur + '/' + sOhne.vorlaeufiger_sachwert_eur);
    pruefe('B', 'B80', 'Sachwert = (Gebäude + 105.000) × 1,2 + 27.840 (nicht × 1,2)', sMit.wert === Math.round((geb + 105000) * 1.2) + 27840, sMit.wert + ' soll ' + (Math.round((geb + 105000) * 1.2) + 27840));
    pruefe('B', 'B80', 'Gegenprobe alter Weg: (Gebäude + 132.840) × 1,2 liegt um 27.840 × 0,2 = 5.568 € höher', Math.round((geb + 132840) * 1.2) - sMit.wert === 5568, Math.round((geb + 132840) * 1.2) - sMit.wert);
    pruefe('B', 'B80', 'Staffel nennt die Zusatzfläche nach der Marktanpassung (§ 8 Abs. 3)', sMit.staffel.some((z) => /Hinterland/.test(z.pos) && /nach der Marktanpassung/.test(z.detail || '')), '');
    pruefe('B', 'B80', 'Bodenwert für das Nachschlagen des Faktors ohne Zusatzfläche (105.000 €)', sMit.bodenwert_eur === 105000, sMit.bodenwert_eur);
    const sMod = sachwert({ ...ein, zusatzflaeche_im_modell: true }, bwH, { wert: 1.2 });
    pruefe('B', 'B80', 'Modell nennt Zusatzflächen im Faktor → alter Weg (× 1,2 auf alles)', sMod.wert === Math.round((geb + 132840) * 1.2), sMod.wert);
    const sKein = sachwert(ein, bwH, null);
    pruefe('B', 'B80', 'ohne Sachwertfaktor dieselbe Summe wie bisher (Gebäude + 132.840)', sKein.wert === geb + 132840, sKein.wert);
    const bwM = bodenwert({ flaeche_qm: 700, brw_sqm: 150, groessenanpassung: UN.manuelleAufteilung({ flaeche_qm: 700, hinterland_qm: 928, hinterland_eur_qm: 30, brw_eur_qm: 150 }), ist_wohnung: true, mea_pct: 50 });
    pruefe('B', 'B80', 'MEA kürzt die Zusatzfläche mit (27.840 × 0,5 = 13.920 €)', bwM.wert_zusatzflaeche === 13920, bwM.wert_zusatzflaeche);
  });
}

/* ══ v3343 · C2 · ANKER = VERGLEICHSMIETE DER WOHNUNG — ALT → NEU (Entscheidung offen, bis Marcel neu einfriert) ══
   Die eingefrorenen Argumente der Ebene C tragen keinen vergleichsmiete_kontext (der kommt im Orchestrator aus
   Dateien und mb.zensus_werte). Hier wird er offline gebaut (Mietspiegel-Werte, Naeherung mit
   tools/mietanker-zensus.json) und der Ertragswert neben den eingefrorenen gestellt. */
try {
  const MA = await lade('lib/mietanker.js'), MW = await lade('lib/mietspiegel/werte.js'), MN = await lade('lib/mietspiegel/naeherung.js'), MK = await lade('lib/kappung.js');
  const ZZ = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/mietanker-zensus.json'), 'utf8'));
  for (const [name, fall] of Object.entries(C.faelle || {})) {
    const a = mitSatz(klon(fall.argumente)), ref = a[0], ags = String(ref.ags || '');
    let w = MW.werteFuer(ags); if (w && w.freigabe === 'gesperrt') w = null;
    a[4].vergleichsmiete_kontext = { ags, werte: w, naeherung_param: w ? null : MN.naeherungParameter(), zensus_zeilen: w ? null : (ZZ.gemeinden[ags] || null), baujahr: ref.build_year,
      signale: MA.signaleAus({ standardstufe: ref.standardstufe, mikrolage: ref.mikrolage, mod_punkte: ref.mod_punkte, baujahr: ref.build_year, zustand: ref.condition }, 2026),
      bremse: MK.mietpreisbremseFuer(ags, new Date('2026-11-12')) };
    const neu = auszug(compute(...a)), alt = fall.soll.ertragswert;
    if (alt == null && neu.ertragswert == null) continue;
    if (alt !== neu.ertragswert) offen('C', 'C2-' + name, 'Ertragswert ' + alt + ' → ' + neu.ertragswert + ' (Anker Vergleichsmiete der Wohnung, v3343; Rohertrag ' + fall.soll.rohertrag + ' → ' + neu.rohertrag + ')');
  }
} catch (e) { hinweise.push('C2 nicht gelaufen: ' + e.message); }

/* ══ v5300h2 · ERBBAURECHT (§ 50 ImmoWertV) UND AUSSENANLAGEN NACH MODELL ══════════════════
   A  amtliches Anwendungsbeispiel des Erbbaurechtskoeffizienten (GAA Braunschweig-Wolfsburg:
      500.000 × 0,79 = 395.000), am echten lib/erbbaurecht.js.
   B  Zwillingsformel Backend = Frontend (pruefwert 41.277), vorlaeufiger Weg ohne Bodenwert
      (Habighorst 17), Volleigentum aus dem fuehrenden Verfahren, Aussenanlagen-Auskunft am
      Herforder Modelltext (6 %, 4 bis 8 %).
   v5320e3 · A-ERB2 jetzt amtlich: ImmoWertA (BMWSB 2023, hier in der hessischen Fassung vom
      21.02.2024) Anhang G.I.2 Fall (1) und Fall (2): finanzmathematischer Wert 254.402 / 232.173 EUR,
      mal Erbbaurechtsfaktor 0,70 / 0,68 = 178.081 / 157.878 EUR. Toleranz 15 EUR: das Beispiel rundet den
      angemessenen Erbbauzins auf 2.432 EUR (97.290 x 2,5 % = 2.432,25), der Kern rechnet ungerundet.
      Zinswahl nach ImmoWertA 50.1, 50.(2).1 und 50.(2).5 (B-ERB9), Zwilling am Anhang-G-Fall (B-ERB10),
      Aussenanlagen-Regelansatz automatisch (B-AUS4, B-AUS5). */
try {
  const EB = await lade('lib/erbbaurecht.js');
  const k = EB.compute({ volleigentum: 500000, bodenwert: 100000, restlaufzeit: 60, objektart: 'efh', restnutzungsdauer: 60, koeffizient: 0.79 });
  pruefe('A', 'A-ERB1', 'Erbbaurechtskoeffizient Braunschweig-Wolfsburg 500.000 × 0,79 = 395.000', k.ok && k.weg === 'koeffizient' && k.erbbaurechtswert === 395000, String(k.erbbaurechtswert));
  E.A.faelle++;
  pruefe('B', 'B-ERB1', 'pruefwert § 50 = 41.277', EB.pruefwert() === 41277, String(EB.pruefwert()));
  try {
    const vm = await import('node:vm');
    const ctx = { window: {} }; vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend/js/erbbau-engine.js'), 'utf8'), ctx);
    /* v6790 · Satz 3,5 ausdruecklich: keine Vorgabe mehr im Kern (Marcel 08.12.2026), der Prueffall bleibt derselbe */
    const fe = ctx.window.Erbbau.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50, erbbauzins: 1200, objektart: 'etw', restnutzungsdauer: 60, zinssatzAngemessen: 3.5 });
    pruefe('B', 'B-ERB2', 'Zwilling Frontend erbbau-engine.js = Backend (41.277)', fe.ok && Math.round(fe.abschlag) === 41277, String(fe.ok && Math.round(fe.abschlag)));
  } catch (e) { pruefe('B', 'B-ERB2', 'Zwilling Frontend laden', false, e.message); }
  const v = EB.vorlaeufigOhneBodenwert({ volleigentum: 417656, bodenwert: 91598 });
  pruefe('B', 'B-ERB3', 'ohne Restlaufzeit: vorlaeufig 417.656 − 91.598 = 326.058 mit Satz', v && v.ok && v.vorlaeufig && v.erbbaurechtswert === 326058 && v.hinweise[0] === EB.SATZ_OHNE_BODENWERT, v ? String(v.erbbaurechtswert) : 'null');
  pruefe('B', 'B-ERB4', 'Kundentext ohne Gedankenstrich und Semikolon', !/[–—;]/.test((v.hinweise || []).join(' ') + EB.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 25, objektart: 'etw' }).hinweise.join(' ')), '');
  pruefe('B', 'B-ERB5', 'ohne Bodenwert kein vorlaeufiger Wert', EB.vorlaeufigOhneBodenwert({ volleigentum: 400000 }) === null, '');
  const vf = EB.volleigentumAusQuercheck({ verfahrenswahl: { verfahren: 'sachwert' }, sachwert: { value_eur: 417656 }, ertragswert: { value_eur: 304000 } });
  pruefe('B', 'B-ERB6', 'Volleigentum aus dem fuehrenden Verfahren (Sachwert)', vf && vf.wert === 417656 && vf.basis === 'sachwert', JSON.stringify(vf));
  const am = CCS.aussenanlagenModell({ hinweis: 'Gesamtnutzungsdauer 80 Jahre und Außenanlagen von im Regelfall 6 % (4 bis 8 %).' }, { aussenanlagen_eur: 30000, aussenanlagen_herkunft: '8 % des Gebäudesachwerts' });
  pruefe('B', 'B-AUS1', 'Aussenanlagen Herford: Regelfall 6, Spanne 4 bis 8, 8 % im Rahmen', am && am.regel_pct === 6 && am.spanne_pct[0] === 4 && am.spanne_pct[1] === 8 && am.im_rahmen === true, JSON.stringify(am && [am.regel_pct, am.spanne_pct, am.im_rahmen]));
  const am0 = CCS.aussenanlagenModell({ hinweis: 'Außenanlagen von im Regelfall 6 % (4 bis 8 %).' }, {});
  pruefe('B', 'B-AUS2', 'ohne eigenen Ansatz: Satz „unter dem Modell“', am0 && !am0.angesetzt && /unter dem Modell/.test(am0.satz), am0 && am0.satz);
  pruefe('B', 'B-AUS3', 'Satz ohne Angabe im Modell: keine Auskunft', CCS.aussenanlagenModell({ modellansaetze: { aussenanlagen_prozent: 'Zeitwerte' } }, {}) === null, '');
  /* Marktpreisindikation im Erbbaurecht (Marcel 30.11.2026, gilt allgemein): die Angebote sind Volleigentum,
     die Umrechnung ist § 50 am Volleigentumswert der Indikation, ohne Restlaufzeit vorlaeufig ohne Bodenwert. */
  /* v6790 · B-ERB7/B-ERB8 pruefen die Mechanik der Umrechnung, nicht den Satz: 3,5 jetzt ausdruecklich als Eingabe
     (bis v6790 war es die Vorgabe des Kerns). Sollwerte 415.990 und 2.206 € bleiben deshalb unveraendert. */
  const mpi = EB.compute({ volleigentum: 431000, bodenwert: 91598, restlaufzeit: 82, erbbauzins: 1000, objektart: 'efh', restnutzungsdauer: 63, zinssatzAngemessen: 3.5 });
  const mpiSoll = 431000 - 91598 + mpi.teile.zinsvorteil - mpi.teile.heimfallabschlag;
  pruefe('B', 'B-ERB7', 'Marktpreisindikation 431.000 im Erbbaurecht (Habighorst 17): Volleigentum − Bodenwert + Zinsvorteil − Heimfall', mpi.ok && Math.abs(mpi.erbbaurechtswert - mpiSoll) < 0.01 && Math.round(mpi.erbbaurechtswert) === 415990, String(Math.round(mpi.erbbaurechtswert)));
  const mpiV = EB.vorlaeufigOhneBodenwert({ volleigentum: 431000, bodenwert: 91598, erbbauzins: 1000, zinssatzAngemessen: 3.5 });
  pruefe('B', 'B-ERB8', 'Marktpreisindikation ohne Restlaufzeit: 431.000 − 91.598 = 339.402, Zinsvorteil nur genannt', mpiV && mpiV.erbbaurechtswert === 339402 && /2\.206 €/.test(mpiV.hinweise.join(' ')), mpiV ? String(mpiV.erbbaurechtswert) : 'null');
  /* ══ v6790 · KEINE VORGABE 3,5 % (Marcel 08.12.2026) ══════════════════════════════════════════════════
     Ohne eigene Angabe, ohne oertlichen Satz und ohne Liegenschaftszins, aber mit Vertragszins: KEIN Wert,
     die Angabe fehlt (kein halbes Rechnen). Ohne Vertragszins braucht die Rechnung den Satz nicht (Differenz
     null), sie rechnet weiter. Die Entschaedigung ohne Angabe ist als Annahme gekennzeichnet. */
  {
    const oS = EB.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50, erbbauzins: 1200, objektart: 'etw', restnutzungsdauer: 60 });
    pruefe('B', 'B-ERB13', 'ohne Satz, ohne Liegenschaftszins, mit Vertragszins: kein Wert, fehlt zinssatz_angemessen', oS && oS.ok === false && oS.fehlt.includes('zinssatz_angemessen') && oS.erbbaurechtswert == null, JSON.stringify(oS && oS.fehlt));
    pruefe('B', 'B-ERB14', 'Gegenprobe: dieselbe Eingabe mit Satz 3,5 rechnet 41.277, die Konstante ist leer', EB.pruefwert() === 41277 && EB.ZINSSATZ_ANGEMESSEN == null, String(EB.ZINSSATZ_ANGEMESSEN));
    const oZ = EB.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50, objektart: 'etw', restnutzungsdauer: 60 });
    const oZsoll = 300000 - 60000 - oZ.teile.heimfallabschlag;
    pruefe('B', 'B-ERB15', 'ohne Vertragszins und ohne Satz: rechnet, Differenz null, Herkunft nicht_benoetigt', oZ.ok && oZ.teile.zinsvorteil === 0 && oZ.annahmen.zinssatzAngemessen == null && oZ.annahmen.zinssatzAngemessenHerkunft === 'nicht_benoetigt' && Math.abs(oZ.erbbaurechtswert - oZsoll) < 0.01, Math.round(oZ.erbbaurechtswert));
    const oV = EB.vorlaeufigOhneBodenwert({ volleigentum: 431000, bodenwert: 91598, erbbauzins: 1000 });
    pruefe('B', 'B-ERB16', 'vorlaeufig ohne Satz: 339.402, keine Zahl zum angemessenen Zins, Satz fehlt mit Weg', oV && oV.erbbaurechtswert === 339402 && oV.teile.zinsAngemessenEur == null && oV.fehlt.includes('zinssatz_angemessen') && oV.hinweise.includes(EB.SATZ_FEHLT) && !/3,5/.test(oV.hinweise.join(' ')) && !/[–—;]/.test(oV.hinweise.join(' ')), oV && JSON.stringify(oV.fehlt));
    const oR = EB.vorlaeufigOhneBodenwert({ volleigentum: 431000, bodenwert: 91598, erbbauzins: 1000, restlaufzeit: 82 });
    const oRw = EB.rechenweg(Object.assign({}, oR, { volleigentum_eur: 431000 }), { ausschuss: 'Der Gutachterausschuss im Kreis Herford' });
    pruefe('B', 'B-ERB17', 'vorlaeufig mit Restlaufzeit, ohne Satz: Zeile 4 nennt den fehlenden Satz und den Ausschuss', oR && /ohne angemessenen Erbbauzinssatz/i.test(oR.hinweise[1]) && oRw && /ohne angemessenen Erbbauzinssatz.*Gutachterausschuss im Kreis Herford/.test(oRw.zeilen[3].text), oRw && oRw.zeilen[3].text);
    pruefe('B', 'B-ERB18', 'Entschaedigung ohne Angabe ist Annahme, mit Angabe nicht', oS && EB.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50, erbbauzins: 1200, zinssatzAngemessen: 3.5, restnutzungsdauer: 60 }).annahmen.entschaedigungHerkunft === 'annahme' && EB.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50, erbbauzins: 1200, zinssatzAngemessen: 3.5, restnutzungsdauer: 60, entschaedigungPct: 75 }).annahmen.entschaedigungHerkunft === 'angegeben', '');
    /* alter Bericht (bis v6790, Herkunft fehlt, 3,5 aus der Vorgabe): nicht umrechnen, aber sagen, dass die Vorgabe nicht mehr gilt */
    const alt = EB.compute({ volleigentum: 438551, bodenwert: 91598, restlaufzeit: 82, erbbauzins: 1000, zinssatzAngemessen: 3.5, kapitalzins: 2.5, restnutzungsdauer: 63 });
    const altA = Object.assign({}, alt.annahmen); delete altA.zinssatzAngemessenHerkunft; delete altA.entschaedigungHerkunft;
    const altRw = EB.rechenweg(Object.assign({}, alt, { annahmen: altA, volleigentum_eur: 438551 }));
    pruefe('B', 'B-ERB19', 'gespeicherter Bericht mit Vorgabe 3,5: Rechenweg sagt „gilt nicht mehr“, Betrag unveraendert, Heimfall als Annahme', altRw && /gilt nicht mehr/.test(altRw.zeilen[3].text) && Math.abs(altRw.zeilen[altRw.zeilen.length - 1].betrag - alt.erbbaurechtswert) < 0.01 && altRw.zeilen.every((x) => !/[–—;]/.test(x.text)), altRw && altRw.zeilen[3].text);
    try {
      const vm3 = await import('node:vm');
      const ctx3 = { window: {} }; vm3.createContext(ctx3);
      vm3.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend/js/erbbau-engine.js'), 'utf8'), ctx3);
      const f13 = ctx3.window.Erbbau.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50, erbbauzins: 1200, objektart: 'etw', restnutzungsdauer: 60 });
      const f15 = ctx3.window.Erbbau.compute({ volleigentum: 300000, bodenwert: 60000, restlaufzeit: 50, objektart: 'etw', restnutzungsdauer: 60 });
      pruefe('B', 'B-ERB20', 'Zwilling Frontend: ohne Satz kein Wert, ohne Vertragszins gleicher Wert wie Backend, keine Vorgabe', f13.ok === false && f13.fehlt.includes('zinssatz_angemessen') && f15.ok && Math.abs(f15.erbbaurechtswert - oZ.erbbaurechtswert) < 0.01 && ctx3.window.Erbbau.ZINSSATZ_ANGEMESSEN == null, JSON.stringify(f13.fehlt));
    } catch (e) { pruefe('B', 'B-ERB20', 'Zwilling Frontend laden', false, e.message); }
    E.B.faelle++;
  }
  /* ══ v7070 · B-BELW-ERB · Kette Erbbaurecht → Beleihungswert nach BelWertV (§ 21, § 4 Abs. 2 Satz 4) ══════════
     Echter lib/erbbaurecht.js liefert die Teile des § 50-Rechenwegs, echter lib/beleihungswert.js liest sie aus dem
     Bericht: Sachwert nach BelWertV ohne vollen Bodenwert, mit Bodenwertanteil des Erbbaurechts, dann der Abschlag
     fuer die Marktlage in Hoehe des Sachwertfaktors. EFH, selbst genutzt, Volleigentum 415.011, Bodenwert 89.643,
     Restlaufzeit 80, Vertrag 1.000 €/J., angemessen 3 %, Liegenschaftszins 1,8 %, RND 61/80. Sollwerte von Hand:
     Bodenwertanteil (2.689,29 − 1.000) × 42,2233 = 71.327, Erbbaurecht 396.695 (Verkehrswert, § 50 ImmoWertV).
     v7100 · Beleihungswert nach der Auslegung der Aufsicht zu § 21 BelWertV: 306.671 + 10.738 + 15.334 (Außenanlagen × 0,9)
     + 89.643 = 422.386 × 0,882 = 372.544 − 21.513 (Boden fällt zurück) − 8.964 (10 % Boden) = 342.067 − Erbbauzins
     1.000 × V(5 %, 80) 19.596 (bleibt bestehen oder unbekannt) = 322.471 → 322.000. */
  {
    const BWK = await import(pathToFileURL(path.join(SRC, 'lib/beleihungswert.js')).href);
    const ebH = EB.compute({ volleigentum: 415011, bodenwert: 89643, restlaufzeit: 80, erbbauzins: 1000, zinssatzAngemessen: 3, kapitalzins: 1.8, restnutzungsdauer: 61, objektart: 'efh' });
    pruefe('B', 'B-BELW-ERB1', 'Erbbaurecht 396.695 (Bodenwertanteil 71.327)', ebH.ok && Math.round(ebH.erbbaurechtswert) === 396695 && Math.round(ebH.teile.zinsvorteil) === 71327, ebH.ok ? String(Math.round(ebH.erbbaurechtswert)) : 'kein Wert');
    const ccH = { sachwert: { available: true, value_eur: 415011, marktangepasst: true, sachwertfaktor: { wert: 0.882, stufe: 'A' }, staffel: [
      { pos: '= Herstellungskosten Gebäude', wert: 446880 }, { pos: '− Alterswertminderung (19 von 80 Jahren)', wert: -106134 }, { pos: '+ Außenanlagen', wert: 28214 }],
      gebaeude_sachwert_eur: 380891, bodenwert_eur: 89643, restnutzungsdauer_jahre: 61, gesamtnutzungsdauer_jahre: 80 },
      verfahrenswahl: { verfahren: 'sachwert' }, erbbaurecht: Object.assign({}, ebH, { volleigentum_eur: 415011 }) };
    const P7 = { mindestzins: { wohnen_pct: 5.5, gewerbe_pct: 6.5 } };
    const bH = BWK.beleihungswert(BWK.eingabenAusBericht(ccH, { objektart: 'haus', eigennutzung: true }), P7);
    wert('B', 'B-BELW-ERB2', 'Sachwert des Erbbaurechts nach BelWertV ohne Erbbauzins (Abschläge 1 bis 3)', bH.sachwert && bH.sachwert.wert, 342067, 0);
    wert('B', 'B-BELW-ERB3', 'Beleihungswert indikativ (Erbbaurecht, Marktabschlag 0,882, Erbbauzins vorsichtig abgezogen)', bH.beleihungswert, 322000, 0);
    /* Gegenprobe: Volleigentum (ohne Erbbaurecht) rechnet mit vollem Bodenwert 422.386 × 0,882 = 372.544 → 372.000 */
    const ccV = Object.assign({}, ccH); delete ccV.erbbaurecht;
    const bV = BWK.beleihungswert(BWK.eingabenAusBericht(ccV, { objektart: 'haus', eigennutzung: true }), P7);
    pruefe('B', 'B-BELW-ERB4', 'Gegenprobe Volleigentum: 372.000, also hängt der Unterschied am Erbbaurecht', bV.beleihungswert === 372000 && bV.beleihungswert !== bH.beleihungswert, String(bV.beleihungswert));
    E.B.faelle++;
  }
  /* v5320e3 · ImmoWertA Anhang G.I.2 */
  const g1 = EB.compute({ volleigentum: 330000, bodenwert: 97290, restlaufzeit: 55, erbbauzins: 1850, zinssatzAngemessen: 2.5, kapitalzins: 1.5, restnutzungsdauer: 36, faktor: 0.70 });
  pruefe('A', 'A-ERB2', 'ImmoWertA Anhang G Fall (1): finanzmathematisch 254.402, x 0,70 = 178.081 (± 15 €)', g1.ok && Math.abs(g1.finanzmathematischer_wert - 254402) <= 15 && Math.abs(g1.erbbaurechtswert - 178081) <= 15 && g1.teile.heimfallabschlag === 0, Math.round(g1.finanzmathematischer_wert) + ' / ' + Math.round(g1.erbbaurechtswert));
  const g2 = EB.compute({ volleigentum: 330000, bodenwert: 97290, restlaufzeit: 27, erbbauzins: 1850, zinssatzAngemessen: 2.5, kapitalzins: 1.5, restnutzungsdauer: 36, entschaedigungPct: 75, gebaeudewertBeiAblauf: 80000, faktor: 0.68 });
  pruefe('A', 'A-ERB3', 'ImmoWertA Anhang G Fall (2): Heimfall 13.380, finanzmathematisch 232.173, x 0,68 = 157.878 (± 15 €)', g2.ok && Math.abs(g2.teile.heimfallabschlag - 13380) <= 2 && Math.abs(g2.finanzmathematischer_wert - 232173) <= 15 && Math.abs(g2.erbbaurechtswert - 157878) <= 15, Math.round(g2.teile.heimfallabschlag) + ' / ' + Math.round(g2.finanzmathematischer_wert) + ' / ' + Math.round(g2.erbbaurechtswert));
  E.A.faelle++;
  const hz = EB.compute({ volleigentum: 438551, bodenwert: 91598, restlaufzeit: 82, erbbauzins: 1000, kapitalzins: 1.8, restnutzungsdauer: 63, objektart: 'efh' });
  pruefe('B', 'B-ERB9', 'Zinswahl ImmoWertA 50.1: ohne oertlichen Satz angemessen = Liegenschaftszins 1,8 %, Wert 374.649 unter Volleigentum', hz.ok && hz.annahmen.zinssatzAngemessen === 1.8 && hz.annahmen.zinssatzAngemessenHerkunft === 'liegenschaftszins' && hz.annahmen.kapitalzinsHerkunft === 'liegenschaftszins' && Math.round(hz.erbbaurechtswert) === 374649 && hz.erbbaurechtswert < 438551, Math.round(hz.erbbaurechtswert) + ' ' + hz.annahmen.zinssatzAngemessenHerkunft);
  try {
    const vm2 = await import('node:vm');
    const ctx2 = { window: {} }; vm2.createContext(ctx2);
    vm2.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend/js/erbbau-engine.js'), 'utf8'), ctx2);
    const fe2 = ctx2.window.Erbbau.compute({ volleigentum: 330000, bodenwert: 97290, restlaufzeit: 27, erbbauzins: 1850, zinssatzAngemessen: 2.5, kapitalzins: 1.5, restnutzungsdauer: 36, entschaedigungPct: 75, gebaeudewertBeiAblauf: 80000, faktor: 0.68 });
    const fe3 = ctx2.window.Erbbau.compute({ volleigentum: 438551, bodenwert: 91598, restlaufzeit: 82, erbbauzins: 1000, kapitalzins: 1.8, restnutzungsdauer: 63, objektart: 'efh' });
    pruefe('B', 'B-ERB10', 'Zwilling Frontend = Backend am Anhang-G-Fall (2) und an der Zinswahl', Math.abs(fe2.erbbaurechtswert - g2.erbbaurechtswert) < 0.01 && Math.abs(fe3.erbbaurechtswert - hz.erbbaurechtswert) < 0.01, Math.round(fe2.erbbaurechtswert) + ' / ' + Math.round(fe3.erbbaurechtswert));
  } catch (e) { pruefe('B', 'B-ERB10', 'Zwilling Frontend laden', false, e.message); }
  /* v5340e4 · Rechenweg des Erbbaurechts: die Zeilen tragen den Wert (Summe), Kundentext ohne Gedankenstrich und Semikolon */
  {
    const rwPruef = (r, voll) => {
      const rw = EB.rechenweg(Object.assign({}, r, { volleigentum_eur: voll, basis: 'sachwert' }));
      if (!rw) return { ok: false, grund: 'kein rechenweg' };
      const z = {}; rw.zeilen.forEach((x) => { z[x.nr] = x; });
      const geb = z[1].betrag - z[2].betrag, diff = z[4].betrag - z[5].betrag;
      const anteil = diff * z[7].betrag, fin = z[3].betrag + (z[8].art === 'minus' ? -Math.abs(z[8].betrag) : z[8].betrag) - z[9].betrag;
      const fak = z[11] && z[11].einheit === 'faktor' ? z[11].betrag : 1;
      const ok = Math.abs(geb - z[3].betrag) < 0.01 && Math.abs(Math.abs(diff) - z[6].betrag) < 0.01 && Math.abs(Math.abs(anteil) - Math.abs(z[8].betrag)) < 0.01
        && Math.abs(fin - z[10].betrag) < 0.01 && Math.abs(fin * fak - z[12].betrag) < 0.01 && Math.abs(z[12].betrag - r.erbbaurechtswert) < 0.01
        && !rw.zeilen.some((x) => /[–—;]/.test(x.text));
      return { ok, grund: Math.round(z[12].betrag) + ' (' + rw.zeilen.length + ' Zeilen)' };
    };
    const hz3 = EB.compute({ volleigentum: 438551, bodenwert: 91598, restlaufzeit: 82, erbbauzins: 1000, zinssatzAngemessen: 3, kapitalzins: 1.8, restnutzungsdauer: 63, objektart: 'efh' });
    const rH = rwPruef(hz3, 438551);
    pruefe('B', 'B-ERB11', 'Rechenweg Habighorst 17 (Erbbauzins Kreis Herford 3 %): Zeilen ergeben 421.574', rH.ok && Math.round(hz3.erbbaurechtswert) === 421574, rH.grund);
    const rG1 = rwPruef(g1, 330000), rG2 = rwPruef(g2, 330000);
    pruefe('A', 'A-ERB4', 'Rechenweg an ImmoWertA Anhang G Fall (1) und (2): Zeilen ergeben den Wert, mit Faktor 0,70 bzw. 0,68 und Heimfall', rG1.ok && rG2.ok, rG1.grund + ' / ' + rG2.grund);
    E.A.faelle++;
    const neg = EB.rechenweg(Object.assign({}, hz3, { erbbaurechtswert: hz3.erbbaurechtswert + 1000, volleigentum_eur: 438551 }));
    const nz = {}; neg.zeilen.forEach((x) => { nz[x.nr] = x; });
    pruefe('B', 'B-ERB12', 'Gegenprobe: ein verstellter Endwert faellt auf (Zeile 10 ungleich Zeile 12 ohne Faktor)', Math.abs(nz[10].betrag - nz[12].betrag) > 1, String(Math.round(nz[12].betrag - nz[10].betrag)));
  }
  const amA = CCS.aussenanlagenModell({ hinweis: 'Außenanlagen von im Regelfall 6 % (4 bis 8 %).' }, { aussenanlagen_eur: 20000, aussenanlagen_herkunft: '6 % des Gebäudesachwerts, Regelfall nach Modell des Gutachterausschusses', aussenanlagen_auto: true });
  pruefe('B', 'B-AUS4', 'automatischer Regelansatz: Satz „nach Modell des Gutachterausschusses (Regelfall 6 %)“', amA && amA.automatisch && /nach Modell des Gutachterausschusses \(Regelfall 6 %\)/.test(amA.satz) && !/[–—;]/.test(amA.satz), amA && amA.satz);
  const nA = NHK.sachwert({ nhk_typ: '1.01', standardstufe: 3, wohnflaeche_qm: 150, objektart: 'efh', baupreisindex: 1.91, gnd_jahre: 80, rnd_jahre: 60, aussenanlagen_pct: 6, aussenanlagen_modell_auto: true }, { vollstaendig: true, wert: 100000 }, null);
  pruefe('B', 'B-AUS5', 'nhk2010: Regelansatz 6 % trägt Herkunft und Kennung', nA && nA.aussenanlagen_auto === true && /^6 % des Gebäudesachwerts, Regelfall nach Modell/.test(String(nA.aussenanlagen_herkunft)), nA && String(nA.aussenanlagen_herkunft));
  E.B.faelle++;
} catch (e) { pruefe('B', 'B-ERB0', 'Erbbaurecht-Abschnitt', false, e.message); }

/* ══ v6590 · gewerke-tipps-1 · Standardstufe gegen abgeleitete Gewerke, Mehrfachauswahl ══
   Habighorst 17 (08.12.2026): Standardstufe 4 eingetragen, vier Gewerke selbst eingeschaetzt
   (Innenwaende 3, Decken 3, Technik 3, Heizung 5), fuenf aus den Ausstattungsangaben abgeleitet
   (Aussenwaende 3, Dach 3, Fenster 4, Boeden 3, Sanitaer 3). Bis v6550 gewann die gewogene 3,29. */
try {
  const aus = { aussenwaende: 3, dach: 3, fenster_tueren: 4, innenwaende: 3, decken_treppen: 3, fussboeden: 3, sanitaer: 3, heizung: 5, sonstige_technik: 3 };
  const woher = { aussenwaende: 'abgeleitet', dach: 'abgeleitet', fenster_tueren: 'abgeleitet', fussboeden: 'abgeleitet', sanitaer: 'abgeleitet',
    innenwaende: 'eigene_angabe', decken_treppen: 'eigene_angabe', heizung: 'eigene_angabe', sonstige_technik: 'eigene_angabe' };
  const basis = { nhk_typ: '1.21', standardstufe: 4, bgf_direkt: 190, wohnflaeche_qm: 140, objektart: 'efh', baupreisindex: 2.0, gnd_jahre: 80, rnd_jahre: 61, aussenanlagen_pct: 8 };
  const bw = { vollstaendig: true, wert: 100000 };
  const kw = (r) => { const m = /\((\d[\d.]*) €\/m²/.exec((r.staffel[0] || {}).pos || ''); return m ? Number(m[1].replace(/\./g, '')) : null; };
  const h = sachwert({ ...basis, ausstattung: aus, ausstattung_woher: woher }, bw, null);
  wert('B', 'B-GEW1', 'Habighorst: eingetragene Standardstufe 4 gilt (Kennwert 1.21 Stufe 4)', kw(h), 1215);
  pruefe('B', 'B-GEW1', 'Hinweis „4 von 9 Gewerken selbst eingeschätzt, 5 nur abgeleitet … Standardstufe 4“',
    (h.hinweise || []).some((x) => /4 von 9 Gewerken selbst eingeschätzt, 5 nur aus den Ausstattungsangaben abgeleitet\. Gerechnet wurde mit der eingetragenen Standardstufe 4/.test(x))
    && h.ausstattung_nicht_gewogen && h.ausstattung_nicht_gewogen.abgeleitete_gewerke.length === 5);
  const g = sachwert({ ...basis, ausstattung: aus }, bw, null);
  wert('B', 'B-GEW2', 'Gegenprobe: ohne Herkunft (alter Weg) gewinnt die gewogene 3,29', kw(g), 1074);
  const e9 = sachwert({ ...basis, ausstattung: aus, ausstattung_woher: Object.fromEntries(Object.keys(aus).map((k) => [k, 'eigene_angabe'])) }, bw, null);
  wert('B', 'B-GEW3', 'alle neun Gewerke selbst eingeschätzt: gewogen (3,29 -> 1.074) trotz Standardstufe 4', kw(e9), 1074);
  const o = sachwert({ ...basis, standardstufe: null, ausstattung: aus, ausstattung_woher: woher }, bw, null);
  wert('B', 'B-GEW4', 'ohne eingetragene Standardstufe: wie bisher gewogen (abgeleitete füllen auf)', kw(o), 1074);
  /* Mehrfachauswahl: Mittel der Einzelkennwerte je Gewerk (SW-RL Anlage 2), 1.01 = 655/725/835/1005/1260 */
  const a3 = { aussenwaende: 3, dach: 3, fenster_tueren: 3, innenwaende: 3, decken_treppen: 3, fussboeden: 3, sanitaer: 3, heizung: 3, sonstige_technik: 3 };
  wert('B', 'B-GEW5', 'Fußböden 2+4 (je 2,5 %): 835 + 5 % × ((725 + 1005)/2 − 835) = 836,5 -> 837', gewogenerKennwert('1.01', a3, { fussboeden: [2, 4] }).kennwert_eur_qm, 837);
  wert('B', 'B-GEW5', 'Fußböden 3+4 = halbe Stufe 3,5 (benachbarte Stufen, linear) -> 839', gewogenerKennwert('1.01', { ...a3, fussboeden: 3.5 }, { fussboeden: [3, 4] }).kennwert_eur_qm,
    gewogenerKennwert('1.01', { ...a3, fussboeden: 3.5 }).kennwert_eur_qm);
  wert('B', 'B-GEW6', 'Gegenprobe: Anteile 4+5 passen nicht zur eingetragenen Stufe 3 -> ohne Anteile (835)', gewogenerKennwert('1.01', a3, { fussboeden: [4, 5] }).kennwert_eur_qm, 835);
  const mp = (await lade('services/DealPilotObjectMapper.js'));
  const mfn = mp.DealPilotObjectMapper || mp.default || mp;
  const toRef = mfn.reportInput || null;
  if (toRef) {
    const r = toRef.call(mfn, { objart: 'EFH', plz: '32278', ort: 'Kirchlengern', str: 'Habighorst', hnr: '17', wfl: '140', baujahr: '2007', ausst_fussboeden: '3', ausst_anteile: '{"fussboeden":[2,4],"dach":[3]}' });
    const ref = (r && r.ref) || (r && r.input) || r || {};
    pruefe('B', 'B-GEW7', 'Mapper: ausst_anteile -> ausstattung_anteile (nur zwei und mehr Stufen)', JSON.stringify(ref.ausstattung_anteile) === '{"fussboeden":[2,4]}', JSON.stringify(ref.ausstattung_anteile));
  } else pruefe('B', 'B-GEW7', 'Mapper-Funktion gefunden', false, Object.keys(mfn).join(','));
  /* Kette, ECHTER Lauf (v6590a): CrossCheck.compute mit ref + Parametern so, wie der Orchestrator sie baut
     (p.ausstattung ist dort IMMER gesetzt). Bis v6590 las dieser Punkt nur den Quelltext und war gruen, waehrend
     die Herkunft im Nur-Wert-Lauf auf Staging nie ankam. */
  const srcRO = fs.readFileSync(path.join(SRC, 'services/ReportOrchestrator.js'), 'utf8');
  const parBlock = srcRO.slice(srcRO.indexOf('/* WNHK-2 · Sachwert-Eingaben */'), srcRO.indexOf('ags: ref.ags || null,   /* v1075-WAGS-2'));
  pruefe('B', 'B-GEW8', 'Orchestrator-Parameter führen ausstattung_woher und ausstattung_anteile (Sachwert-Eingaben)',
    /ausstattung_woher: \(ref\.ausstattung_herkunft && ref\.ausstattung_herkunft\.woher\) \|\| null/.test(parBlock) && /ausstattung_anteile: ref\.ausstattung_anteile \|\| null/.test(parBlock)
    && /ausstattung_anteile: \(input\.ausstattung_anteile/.test(srcRO) && /woher: _zus\.woher/.test(srcRO));
  const refH = { property_type: 'haus', property_subtype: 'efh', living_area: 140, build_year: 2007, plot_area: 730, nhk_typ: '1.21', standardstufe: 4, bgf: 190,
    ausstattung: aus, ausstattung_herkunft: { woher } };
  const parH = (x) => Object.assign({ brw_sqm: 200, nhk_typ: '1.21', standardstufe: 4, bgf_direkt: 190, ausstattung: aus,
    ausstattung_woher: woher }, x || {});
  const lvH = { available: true, value_sqm: 200 };
  const k1 = kw((compute(refH, lvH, null, null, parH()) || {}).sachwert || { staffel: [] });
  wert('B', 'B-GEW9', 'Kette compute (Parameter wie Orchestrator): Habighorst rechnet Stufe 4', k1, 1215);
  const k2 = kw((compute(Object.assign({}, refH, { ausstattung_herkunft: null }), lvH, null, null, parH({ ausstattung_woher: null })) || {}).sachwert || { staffel: [] });
  wert('B', 'B-GEW9', 'Gegenprobe compute: Parameter ohne Herkunft -> gewogen 1.074 (der Fehler bis v6590)', k2, 1074);
  E.B.faelle++;
} catch (e) { pruefe('B', 'B-GEW0', 'Gewerke-Abschnitt', false, e.message); }

/* ══ v6720 · gewerke-praxis-1 · Gutachtenpraxis Standardstufe (Marcel 08.12.2026, vier Fachfragen) ══
   Quellen: ImmoWertA zu Anlage 4, IV.(III).3 bis IV.(III).5 mit Beispiel Kostenkennwert (S. 72-74);
   SW-RL 2012 Nr. 4.1.1.2 und Anlage 2; Sachwertmodell Bielefeld Anlage 2 (Gebaeudestandardkennzahl).
   Bericht: Dateien/Konzepte/Standardstufe-Gewerke-Recherche-2026-12-08.md */
try {
  /* Frage 3 · das amtliche Beispiel selbst, diesmal mit seinen Mehrfachnennungen als ANTEILE statt als
     vorgerechnete Kommastufen: Heizung 0,6 x Stufe 3 + 0,4 x Stufe 4 */
  const bspStufen = { aussenwaende: 3, dach: 3.5, fenster_tueren: 4, innenwaende: 3.5, decken_treppen: 4, fussboeden: 3.5, sanitaer: 1, heizung: 3.5, sonstige_technik: 1.5 };
  const bspAnteile = { dach: [3, 4], innenwaende: [3, 4], fussboeden: [3, 4], heizung: { 3: 60, 4: 40 }, sonstige_technik: [1, 2] };
  const bsp = gewogenerKennwert('1.01', bspStufen, bspAnteile);
  wert('B', 'B-GEW10', 'ImmoWertA-Beispiel mit Anteilen (Heizung 60/40 als { "3": 60, "4": 40 }) = 880 €/m² BGF', bsp.kennwert_eur_qm, 880);
  const tH = (bsp.teile || []).find((x) => x.gewerk === 'heizung') || {};
  pruefe('B', 'B-GEW10', 'Heizung: gewogene Stufe 3,4, Anteile 60/40 im Rechenweg', tH.stufe === 3.4 && JSON.stringify(tH.anteile_pct) === '[60,40]', JSON.stringify(tH));
  wert('B', 'B-GEW10', 'Gegenprobe: Heizung gleichmäßig [3, 4] statt 60/40 -> 882 (nicht das Beispiel)',
    gewogenerKennwert('1.01', bspStufen, { ...bspAnteile, heizung: [3, 4] }).kennwert_eur_qm, 882);
  wert('B', 'B-GEW10', 'Anteile als Bruch (0,6/0,4) = Prozent (60/40)', gewogenerKennwert('1.01', bspStufen, { ...bspAnteile, heizung: { 3: 0.6, 4: 0.4 } }).kennwert_eur_qm, 880);
  const a3b = { aussenwaende: 3, dach: 3, fenster_tueren: 3, innenwaende: 3, decken_treppen: 3, fussboeden: 3, sanitaer: 3, heizung: 3, sonstige_technik: 3 };
  wert('B', 'B-GEW10', 'Gegenprobe: 2+4 mit 90/10 (Mittel 2,2) passt nicht zur Stufe 3 -> ohne Anteile (835)',
    gewogenerKennwert('1.01', a3b, { fussboeden: { 2: 90, 4: 10 } }).kennwert_eur_qm, 835);

  /* Frage 1 · alle neun Gewerke eigene Angabe, eingetragen 4, gewogen 3,29: gewogen bleibt massgeblich,
     der Widerspruch wird gezeigt (Grenze mehr als eine halbe Stufe) */
  const aus = { aussenwaende: 3, dach: 3, fenster_tueren: 4, innenwaende: 3, decken_treppen: 3, fussboeden: 3, sanitaer: 3, heizung: 5, sonstige_technik: 3 };
  const alleEigen = Object.fromEntries(Object.keys(aus).map((k) => [k, 'eigene_angabe']));
  const basis = { nhk_typ: '1.21', standardstufe: 4, bgf_direkt: 190, wohnflaeche_qm: 140, objektart: 'efh', baupreisindex: 2.0, gnd_jahre: 80, rnd_jahre: 61, aussenanlagen_pct: 8 };
  const bw = { vollstaendig: true, wert: 100000 };
  const kw = (r) => { const m = /\((\d[\d.]*) €\/m²/.exec((r.staffel[0] || {}).pos || ''); return m ? Number(m[1].replace(/\./g, '')) : null; };
  const w4 = sachwert({ ...basis, ausstattung: aus, ausstattung_woher: alleEigen }, bw, null);
  wert('B', 'B-GEW11', 'neun eigene Gewerke, eingetragen 4: Kennwert aus den Gewerken (3,29 -> 1.074)', kw(w4), 1074);
  pruefe('B', 'B-GEW11', 'Widerspruch ausgewiesen: eingetragen 4, gewogen 3,29, Differenz −0,71, Hinweis mit ImmoWertA',
    w4.standardstufe_widerspruch && w4.standardstufe_widerspruch.eingetragen === 4 && w4.standardstufe_widerspruch.gewogen === 3.29
      && w4.standardstufe_widerspruch.differenz === -0.71 && (w4.hinweise || []).some((x) => /^Widerspruch in den Angaben: eingetragen ist Standardstufe 4, die neun selbst eingeschätzten Gewerke ergeben gewogen 3,29 \(-0,71 Stufen\)\. Gerechnet wird wie in der Gutachtenpraxis mit den Gewerken \(ImmoWertA zu Anlage 4, IV\.\(III\)\.5\)/.test(x)),
    JSON.stringify(w4.standardstufe_widerspruch));
  const w3 = sachwert({ ...basis, standardstufe: 3, ausstattung: aus, ausstattung_woher: alleEigen }, bw, null);
  pruefe('B', 'B-GEW11', 'Gegenprobe: eingetragen 3 (Abstand 0,29) -> kein Widerspruch', !w3.standardstufe_widerspruch && kw(w3) === 1074, JSON.stringify(w3.standardstufe_widerspruch));
  const w0 = sachwert({ ...basis, standardstufe: null, ausstattung: aus, ausstattung_woher: alleEigen }, bw, null);
  pruefe('B', 'B-GEW11', 'Gegenprobe: ohne eingetragene Stufe -> kein Widerspruch', !w0.standardstufe_widerspruch && kw(w0) === 1074);
  const wa = sachwert({ ...basis, ausstattung: aus, ausstattung_woher: { ...alleEigen, dach: 'abgeleitet' } }, bw, null);
  pruefe('B', 'B-GEW11', 'Gegenprobe: ein Gewerk nur abgeleitet -> eingetragene 4 gilt (1.215), kein Widerspruch', kw(wa) === 1215 && !wa.standardstufe_widerspruch);

  /* Frage 2 · Ableitung nach Baujahr und Bauteiljahr (ImmoWertA IV.(III).5 a: Jahreszahlen = Waermeschutz ihrer Zeit) */
  const AS = await lade('lib/ausstattung_stufen.js');
  const eqH = { eq_walls: 'AUSSENWAENDE_GEDAEMMT', eq_roof: 'DACHPFANNEN', eq_windows: 'DREIFACHVERGLASUNG', eq_bath: 'EIN_BAD', eq_guest_wc: 'GAESTE_WC', eq_floor: 'FLIESEN' };
  const h07 = AS.ableiten(eqH, { baujahr: 2007, stichjahr: 2026 });
  pruefe('B', 'B-GEW12', 'Habighorst Bj 2007: Außenwände gedämmt 3,5 (Stufe 3 und 4, „Wärmedämmung (nach ca. 2005)“), Dach 3,5, Fenster 4',
    h07.gewerke.aussenwaende === 3.5 && h07.gewerke.dach === 3.5 && h07.gewerke.fenster_tueren === 4 && JSON.stringify(h07.anteile.aussenwaende) === '[3,4]'
      && h07.hinweise.some((x) => /Außenwände gedämmt nach ca\. 2005: Merkmale der Stufen 3 und 4 \(Baujahr 2007\): Stufe 3,5 statt 3/.test(x)), JSON.stringify(h07.gewerke));
  const hOhne = AS.ableiten(eqH);
  pruefe('B', 'B-GEW12', 'Gegenprobe: ohne Baujahr wie bisher (Außenwände 3, Dach 3)', hOhne.gewerke.aussenwaende === 3 && hOhne.gewerke.dach === 3);
  const h85 = AS.ableiten({ ...eqH, eq_windows: 'ISOLIERVERGLASUNG', eq_heating: 'FUSSBODENHEIZUNG' }, { baujahr: 1985, stichjahr: 2026, mod: { aussenwand: 'Keine/Nie', fenster: 'Keine/Nie' } });
  pruefe('B', 'B-GEW12', 'Bj 1985 nie modernisiert: Außenwände 2 (vor ca. 1995), Isolierverglasung 2, Fußbodenheizung 2 („(vor ca. 1995)“ in Stufe 2), Dach unbekannt 3',
    h85.gewerke.aussenwaende === 2 && h85.gewerke.fenster_tueren === 2 && h85.gewerke.heizung === 2 && h85.gewerke.dach === 3, JSON.stringify(h85.gewerke));
  const h85m = AS.ableiten({ ...eqH, eq_heating: 'FUSSBODENHEIZUNG' }, { baujahr: 1985, stichjahr: 2026, mod: { aussenwand: '< 5 Jahre', dach: '10 - 20 Jahre', heizung: '5 - 10 Jahre' } });
  pruefe('B', 'B-GEW12', 'Bj 1985, Fassade vor < 5 J., Dach vor 10-20 J. gedämmt: 3,5 / 3,5; Fußbodenheizung alt, Erzeuger neu: 3',
    h85m.gewerke.aussenwaende === 3.5 && h85m.gewerke.dach === 3.5 && h85m.gewerke.heizung === 3, JSON.stringify(h85m.gewerke));
  const h85x = AS.ableiten({ eq_walls: 'AUSSENWAENDE_GEDAEMMT' }, { baujahr: 1985, stichjahr: 2026, mod: { aussenwand: '> 20 Jahre' } });
  pruefe('B', 'B-GEW12', 'Gegenprobe: Fassade „> 20 Jahre“ bei Bj 1985 (1985 bis 2006, Jahr unklar) -> bleibt 3', h85x.gewerke.aussenwaende === 3);
  const h70 = AS.ableiten({ eq_walls: 'AUSSENWAENDE_NICHT_GEDAEMMT' }, { baujahr: 1965, stichjahr: 2026 });
  pruefe('B', 'B-GEW12', 'Bj 1965 nicht gedämmt: 1,5 („kein Wärmeschutz (vor ca. 1980)“ = 1, Mauerwerk 2); Bj 1990: 2',
    h70.gewerke.aussenwaende === 1.5 && AS.ableiten({ eq_walls: 'AUSSENWAENDE_NICHT_GEDAEMMT' }, { baujahr: 1990, stichjahr: 2026 }).gewerke.aussenwaende === 2);
  const hFw = AS.ableiten({ eq_heating: 'ZENTRALHEIZUNG', eq_energie: 'FERNWAERME' }, { baujahr: 2010 });
  const hWp = AS.ableiten({ eq_heating: 'FUSSBODENHEIZUNG', eq_energie: 'WAERMEPUMPE' }, { baujahr: 1985, stichjahr: 2026 });
  pruefe('B', 'B-GEW12', 'Fernwärme hebt nicht mehr auf 4 (Anlage 4: Fernheizung nur Stufe 2/3); Wärmepumpe hebt FBH von 1985 auf 5',
    hFw.gewerke.heizung === 3 && hWp.gewerke.heizung === 5, hFw.gewerke.heizung + ' / ' + hWp.gewerke.heizung);
  const bj = AS.bauteilJahre(1970, '10 - 20 Jahre', 2026);
  pruefe('B', 'B-GEW12', 'Bauteiljahr: Bj 1970, modernisiert vor 10-20 Jahren -> 2006 bis 2016', bj.von === 2006 && bj.bis === 2016, JSON.stringify(bj));
  /* Kette: Mapper (echt) -> mod_bauteile; Orchestrator und Vorschlag-API reichen Baujahr und Bauteiljahre an ableiten() */
  const mp = (await lade('services/DealPilotObjectMapper.js'));
  const mfn = mp.DealPilotObjectMapper || mp.default || mp;
  const r = mfn.reportInput.call(mfn, { objart: 'EFH', plz: '32278', ort: 'Muster', wfl: '140', baujahr: '2007', mod_aussenwand: '< 5 Jahre', mod_dach: 'Keine/Nie', ausst_anteile: '{"heizung":{"3":60,"4":40}}' });
  const ref = (r && r.ref) || (r && r.input) || r || {};
  pruefe('B', 'B-GEW13', 'Mapper: mod_aussenwand/mod_dach -> mod_bauteile; Anteile 60/40 -> ausstattung_anteile als Objekt',
    JSON.stringify(ref.mod_bauteile) === '{"aussenwand":"< 5 Jahre","dach":"Keine/Nie"}' && JSON.stringify(ref.ausstattung_anteile) === '{"heizung":{"3":60,"4":40}}',
    JSON.stringify(ref.mod_bauteile) + ' ' + JSON.stringify(ref.ausstattung_anteile));
  const srcRO = fs.readFileSync(path.join(SRC, 'services/ReportOrchestrator.js'), 'utf8');
  const srcApi = fs.readFileSync(path.join(SRC, 'routes/api.js'), 'utf8');
  pruefe('B', 'B-GEW13', 'Orchestrator und /ausstattung/vorschlag rufen ableiten() mit Baujahr und mod_bauteile',
    /ausstAbleiten\(ref, \{ baujahr: ref\.build_year, stichjahr: new Date\(\)\.getFullYear\(\),\s*mod: ref\.mod_bauteile \|\| \{\} \}\)/.test(srcRO)
      && /mod_bauteile: \(input\.mod_bauteile && typeof input\.mod_bauteile === 'object'\)/.test(srcRO)
      && /ableiten\(eq, kx \? \{ baujahr: kx\.baujahr/.test(srcApi));
  /* Kette compute: der Widerspruch kommt im Bericht an */
  const refW = { property_type: 'haus', property_subtype: 'efh', living_area: 140, build_year: 2007, plot_area: 730, nhk_typ: '1.21', standardstufe: 4, bgf: 190,
    ausstattung: aus, ausstattung_herkunft: { woher: alleEigen } };
  const parW = { brw_sqm: 200, nhk_typ: '1.21', standardstufe: 4, bgf_direkt: 190, ausstattung: aus, ausstattung_woher: alleEigen };
  const cw = compute(refW, { available: true, value_sqm: 200 }, null, null, parW) || {};
  const cwS = JSON.stringify(cw);
  pruefe('B', 'B-GEW13', 'Kette compute: standardstufe_widerspruch kommt im Ergebnis an', /"standardstufe_widerspruch":\{"eingetragen":4,"gewogen":3.29/.test(cwS));
  E.B.faelle++;
} catch (e) { pruefe('B', 'B-GEW10', 'Gewerke-Praxis-Abschnitt', false, e.message); }

/* ══ AUSGABE ═════════════════════════════════════════════════════════ */
if (ALLE) detail.forEach((z) => console.log(z));
const titel = { A: 'amtliche Anwendungsbeispiele', B: 'Prompt-Testfälle 1–11', C: 'Demo-Objekte (eingefroren ' + (C.stand || '–') + ')' };
console.log('wertermittlung-pruefen v2854 · Uhr ' + new _Date(FEST).toISOString().slice(0, 10));
for (const eb of ['A', 'B', 'C']) {
  const x = E[eb];
  console.log('  Ebene ' + eb + ' ' + titel[eb].padEnd(38) + x.faelle + ' Fälle, ' + x.werte + ' Werte, '
    + (x.werte - x.rot) + ' grün, ' + x.rot + ' rot' + (x.offen ? ', ' + x.offen + ' Entscheidung offen' : ''));
}
const fns = Object.keys(ruf);
console.log('  Deckung: ' + geladen.length + ' Dateien echt geladen (' + geladen.map((g) => path.basename(g, '.js')).join(', ') + ')'
  + (VS ? '' : '; ValuationService NICHT geladen: ' + vsGrund) + (pgGestellt ? '; pg gestellt' : ''));
console.log('  Gerufen: ' + fns.map((n) => n.replace(/^.*\./, '') + ' ' + ruf[n] + '×').join(', '));
const PFLICHT = ['ErtragswertService.ertragswert', 'ErtragswertService.bodenwert', 'CrossCheckService.compute', 'nhk2010.sachwert', 'barwertfaktor', 'abzinsungsfaktor'];
const ungerufen = PFLICHT.filter((n) => !ruf[n]);
if (ungerufen.length) { console.log('  PRUEFER KAPUTT: nie gerufen: ' + ungerufen.join(', ')); process.exit(2); }
if (!Object.keys(C.faelle || {}).length) { console.log('  PRUEFER KAPUTT: Ebene C leer'); process.exit(2); }
if (rotListe.length) {
  console.log('ROT (' + rotListe.length + '):');
  rotListe.slice(0, 14).forEach((z) => console.log('  ' + z));
  if (rotListe.length > 14) console.log('  … ' + (rotListe.length - 14) + ' weitere (--alle)');
}
if (offenListe.length && !ALLE) {
  console.log('Entscheidung offen (IST geprüft, kein Rot):');
  offenListe.forEach((z) => console.log('  ' + (z.length > 150 ? z.slice(0, 147) + '…' : z)));
}
hinweise.forEach((h) => console.log('HINWEIS ' + (h.length > 160 ? h.slice(0, 157) + '…' : h)));
console.log(rotListe.length ? 'RC=1' : 'RC=0 sauber');
process.exit(rotListe.length ? 1 : 0);
