/* ═══════════════════════════════════════════════════════════════════════════
   tools/mcp-strategie-pruefen.mjs — v6450 · Marktzinsen, Zielbild und Steuer im Connector (backend/src/services/mcp/strategie.js)

   Marcel 07.12.2026 abends: „Warum fragt er nach Bauzinsen? Die haben wir doch … DealPilot soll auch sagen, wenn er die Miete mit dem
   Potenzial als Investor hochrechnet. Aus dem Video muss Ankauf, Bestand, Zielbild hervorgehen … Und auch die Steuer.“

   Ohne Datenbank und ohne Netz, mit erfundenen Daten:
     A  marktzinsen: Tabelle aus DEM Zinsmodell (bauzinsService.berechnen + matrix, Werte = zinsFuer), Effektivzins, Verlauf, hervorgehoben,
        Anschlussfinanzierung (Marktzins der Bindung und LTV-Stufe, Differenz, Zinsen erstes Jahr, was_waere_wenn mit genau diesem Zins),
        ohne id die Bindungsenden im Bestand (nur Bestand, sortiert), Gegenproben (Modell nicht erreichbar, fremdes Objekt, ohne Darlehen)
     B  objekt_zielbild: Bestand = „Halten und optimieren“ ohne Kaufempfehlung und Zielkaufpreis (auch wenn der Steckbrief „Kaufen“ trägt),
        Ankauf = Empfehlung des Scores, Hebel mit DealPilot-Marktzins, Hochrechnung mit eigenen Angaben, fehlt ohne Potenzial
     C  objekt_steuer: Wasserfall Einnahmen minus Gruppen = Ergebnis, Jahr (Vorjahr), Verlauf, Wendepunkt, AfA, Halter privat und Gesellschaft,
        15-%-Frist mit Erhaltung und anschaffungsnahen Kosten der Fristjahre, veraltete Posten, leer ohne Anlage V
     D  Hochrechnung an jeder Stelle (Steckbrief, Stufen, Ist und Soll, Cockpit, Mietspiegel, Mietleiter, Ansichten), EIN Satz
     E  Verdrahtung: tools/list (lesen, Ansicht ui://dealpilot/strategie-v6450.html), resources/read, Anleitung (11) (17) (18), hilfe_suchen
        (Bauzinsen → marktzinsen, Netz nur zum Abgleich), Rechte, Pilot-Tabelle
     F  Kundentext: kein Gedankenstrich, kein Semikolon, keine Datenquellen- oder Anbieternamen, keine Produktpreise, kein NaN
     H  Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp): sechs Fälle hell und dunkel bei 720 und 390 px, kein Überlauf, Logo,
        Knopf schickt ui/message als Liste, Gegenproben. --bilder=<ordner> legt Bildschirmfotos ab, --daten=<json> nimmt echte Ergebnisse
        (vom Live-Prüfer, Demokonto) statt der erfundenen.
   Aufruf: node tools/mcp-strategie-pruefen.mjs [--ohne-browser] [--bilder=Dateien/MCP/ansichten-v6450] [--daten=<datei.json>]   RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const nah = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= (tol == null ? 0.011 : tol);

/* ── erfundene Daten ── */
const U = 'u-strategie';
const ID = (i) => '0000000' + i + '-3333-4444-8555-' + String(666600000000 + i);
const HEUTE = new Date(Date.UTC(2026, 11, 7));
const WOHNUNGEN = [{ nr: '1', ist: 600, soll: 700, soll_herkunft: 'eigene Angabe' }, { nr: '2', ist: 550, soll: 640, soll_herkunft: 'Mietspiegel, Oberwert' }];
const POT = { stand: '2026-11-03', stufen: { bestand: { kaltmiete_monat: 1150, kaltmiete_jahr: 13800, bmy: 6.2, dscr: 1.3, ertragswert: 240000 },
  mieterhoehung: { jahr: 2027, kaltmiete_monat: 1340, kaltmiete_jahr: 16080, bmy: 7.2, dscr: 1.5, ertragswert: 250000, kosten: 0 },
  zielbild: { kaltmiete_monat: 1500, kaltmiete_jahr: 18000, bmy: 7.1, dscr: 1.7, ertragswert: 280000, kosten: 30000 } }, wohnungen: WOHNUNGEN };
const OBJ = {
  [ID(1)]: { id: ID(1), seq_no: '2026-901', name: 'Musterweg 3', data: { str: 'Musterweg', hnr: '3', plz: '12345', ort: 'Musterstadt', objart: 'MFH', kp: '220.000', nkm: '1.150',
    kaufdat: '2024-12-23', d1: '180.000', d1z: '4,0', d1_bindj: '10', _kpis_bindung_ende: '2028-06', _kpis_rs_bindung: 150000, _kpis_ltv: 82, halter: 'privat', grenz: '42',
    _deal_won: true, san: '30000', san_ust: 'brutto', afa_satz: '2,0', geb_ant: '70', _potenzial: { zusammenfassung: POT } } },
  [ID(2)]: { id: ID(2), seq_no: '2026-902', name: 'Am Markt 7', data: { str: 'Am Markt', hnr: '7', plz: '12345', ort: 'Musterstadt', objart: 'ETW', kp: '189.000', nkm: '690',
    kaufdat: '2020-01-10', d1: '150.000', d1z: '1,6', d1_bindj: '10', _kpis_bindung_ende: '2030-01', _kpis_rs_bindung: 98000, _kpis_ltv: 58, halter: 'gmbh1', _deal_won: true } },
  [ID(3)]: { id: ID(3), seq_no: '2026-903', name: 'Lindenallee 21', data: { str: 'Lindenallee', hnr: '21', plz: '12347', ort: 'Musterstadt', objart: 'EFH', kp: '310.000', nkm: '1.100',
    d1: '250.000', d1z: '3,9', d1_bindj: '15', _kpis_bindung_ende: '2041-08', _kpis_ltv: 80 } },   /* Ankauf, nicht im Bestand */
  [ID(4)]: { id: ID(4), seq_no: '2026-904', name: 'Feldweg 11', data: { str: 'Feldweg', hnr: '11', plz: '32052', ort: 'Beispielstadt', objart: 'ZFH', kp: '250.000', nkm: '1.300', kaufdat: '2025-09-15', _deal_won: true } }
};
const STEUER = { [ID(1)]: [
  { year: 2024, einnahmen_vv: '400.00', einnahmen_km: '400', einnahmen_nk: '0', immo_result: '300.00', refund: '-126.00', marginal_tax_rate: '0.42', afa: '100', schuldzinsen: '0', erhaltungsaufwand: '0', anschaffungsnah: '0', updated_at: '2026-11-03T10:00:00Z' },
  { year: 2025, einnahmen_vv: '14000.00', einnahmen_km: '13800', einnahmen_nk: '200', immo_result: '-9000.00', refund: '3780.00', marginal_tax_rate: '0.42', afa: '3080', schuldzinsen: '7100', erhaltungsaufwand: '12000', anschaffungsnah: '0', hausverwaltung: '820', updated_at: '2026-11-03T10:00:00Z' },
  { year: 2026, einnahmen_vv: '14100.00', einnahmen_km: '13900', einnahmen_nk: '200', immo_result: '1200.00', refund: '-504.00', marginal_tax_rate: '0.42', afa: '3080', schuldzinsen: '6950', erhaltungsaufwand: '2000', anschaffungsnah: '0', updated_at: '2026-11-03T10:00:00Z' },
  { year: 2027, einnahmen_vv: '16100.00', einnahmen_km: '15900', einnahmen_nk: '200', immo_result: '3500.00', refund: '-1470.00', marginal_tax_rate: '0.42', afa: '3080', schuldzinsen: '6800', erhaltungsaufwand: '1000', anschaffungsnah: '1500', updated_at: '2026-11-03T10:00:00Z' }] };
const MANDANTEN = { list: [{ id: 'gmbh1', name: 'Muster Immobilien GmbH', rechtsform: 'gmbh', regime: { kst: 15.825 } }] };

const POOL = { _q: async (sql, p) => {
  const s = String(sql);
  if (/FROM tax_records/.test(s)) return { rows: (STEUER[p[0]] || []).map((x) => Object.assign({}, x)) };
  if (/FROM objects WHERE id = \$1 AND user_id/.test(s)) { const o = OBJ[p[0]]; return o && p[1] === U ? { rowCount: 1, rows: [JSON.parse(JSON.stringify(o))] } : { rowCount: 0, rows: [] }; }
  if (/FROM objects WHERE user_id = \$1 AND kunden_freigabe_id IS NULL/.test(s)) return p[0] === U ? { rows: Object.values(OBJ).map((o) => JSON.parse(JSON.stringify(o))) } : { rows: [] };
  return { rowCount: 0, rows: [] };
} };
POOL.query = (...a) => POOL._q(...a);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool' || req === '../../db/pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const SG = require(B('services/mcp/strategie.js'));
const BZ = require(B('services/bauzinsService.js'));
const V = require(B('services/mcp/visuell.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const RPC = require(B('services/mcpRpc.js'));
const RECHTE = require(B('services/mcpRechte.js'));

/* Zinsmodell mit erfundenen Reihen, gerechnet von DEM Kern (berechnen) */
function zinsDaten() {
  const tage = {}, monate = {};
  const bund = { 5: 2.31, 10: 2.62, 15: 2.86, 20: 3.02 };
  BZ.LAUFZEITEN.forEach((b) => {
    tage[b] = [];
    for (let i = 0; i < 70; i++) { const d = new Date(Date.UTC(2026, 8, 28) + i * 86400000); if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
      tage[b].push({ datum: d.toISOString().slice(0, 10), bund: Math.round((bund[b] + Math.sin(i / 9) * 0.08) * 1000) / 1000, pfandbrief: null }); }
    monate[b] = [];
    for (let m = 0; m < 13; m++) { const mo = new Date(Date.UTC(2025, 10 + m, 1)).toISOString().slice(0, 7); monate[b].push({ monat: mo, mfi: 3.6 + m * 0.02 + (b === 5 ? 0.3 : 0), bund_avg: bund[b], aufschlag: 0.9 + (b === 5 ? 0.6 : 0), reihe: BZ.MFI_REIHE[b] }); }
  });
  return { tage, monate, quelle: 'live', abgerufen: '2026-12-05T18:00:00Z' };
}
const BZW = BZ.berechnen(zinsDaten());
let WWW = [], BZ_AUS = false;
SG._setzeDeps({ heute: () => HEUTE, bauzins: async () => (BZ_AUS ? { quelle: 'unavailable' } : BZW),
  wasWaereWenn: async (ctx, a) => { WWW.push(a); return { ok: true, vorher: { ok: true, kennzahlen: { kapitaldienst_jahr: 10800, cashflow_vor_steuer_monat: 120, dscr: 1.31 } },
    nachher: { ok: true, kennzahlen: { kapitaldienst_jahr: 10600, cashflow_vor_steuer_monat: 137, dscr: 1.34 } } }; },
  mandanten: async () => MANDANTEN,
  steckbrief: async (ctx, id) => STECKBRIEF[id] ? JSON.parse(JSON.stringify(STECKBRIEF[id])) : { ok: false, hinweis: 'x' } });
const ctx = (uid) => ({ userId: uid || U, basis: 'https://app.test', merkeObjekt() {} });
const ruf = async (name, a, uid) => { const w = W.finde(name); const e = await w.fn(ctx(uid), a); return { e, ant: V.antwort(name, e, {}) }; };

/* Steckbrief-Attrappen (Form wie visuell.objekt_steckbrief) */
const STUFEN = { spalten: [{ key: 'ankauf', titel: 'Ankauf', stand: '2024-12-23' }, { key: 'heute', titel: 'Heute', stand: '2026-11-03' }, { key: 'mieterhoehung', titel: 'Mieterhöhung 2027', stand: '2026-11-03' }, { key: 'zielbild', titel: 'Zielbild', stand: '2026-11-03' }],
  zeilen: [{ kennzahl: 'Kaltmiete im Monat', einheit: 'eur', werte: { ankauf: 1100, heute: 1150, mieterhoehung: 1340, zielbild: 1500 } }, { kennzahl: 'Bruttorendite', einheit: 'pct', werte: { ankauf: 6, heute: 6.2, mieterhoehung: 7.2, zielbild: 7.1 } },
    { kennzahl: 'DSCR', einheit: 'z2', werte: { ankauf: 1.2, heute: 1.3, mieterhoehung: 1.5, zielbild: 1.7 } }, { kennzahl: 'Ertragswert', einheit: 'eur', werte: { heute: 240000, mieterhoehung: 250000, zielbild: 280000 } },
    { kennzahl: 'Maßnahmen', einheit: 'eur', werte: { mieterhoehung: 0, zielbild: 30000 } }], stand: '2026-11-03', zielerreichung_hinweis: 'Die Prozentzahl der Zielerreichung rechnet DealPilot in der Pilot-Analyse.' };
const STECKBRIEF = {
  [ID(1)]: { ok: true, art: 'steckbrief', id: ID(1), kauf: { kaufpreis: 220000 }, miete: { ist_monat: 1150, soll_monat: 1340, soll_ab: 2027, zielbild_monat: 1500, vergleichsmiete_je_m2: 7.4, vergleichsmiete_quelle: 'Ortsübliche Vergleichsmiete (§ 558 BGB), qualifizierter Mietspiegel', potenzial_stand: '2026-11-03' },
    kennzahlen: { bruttorendite_pct: { wert: 6.27 }, cashflow_vor_steuer_jahr: { wert: 1440 }, cashflow_nach_steuer_jahr: { wert: 2100 }, dscr: { wert: 1.31 }, ltv_pct: { wert: 82 } },
    gesamtbewertung: { score: { name: 'Investor Deal Score', punkte: 72, stufe: { wort: 'Gut' } }, empfehlung: { text: 'Kaufen', quelle: 'Pilot-Analyse' }, bestand: { ist_miete_monat: 1150 },
      hebel: ['Miete: Erhöhung bis zur zulässigen Miete, rund 190 € mehr im Monat (1.150 € auf 1.340 €, gespeicherter Stand vom 03.11.2026)', 'Finanzierung: Zinsbindung endet am 01.06.2028 (noch 18 Monate), Anschlussfinanzierung rechtzeitig vergleichen', 'Kosten: nicht umlagefähige Kosten von 1.200 € im Jahr prüfen'] },
    stufen: STUFEN, verlauf: [{ stufe: 'Bestand', kaltmiete_jahr: 13800 }, { stufe: 'Mieterhöhung', kaltmiete_jahr: 16080 }, { stufe: 'Zielbild', kaltmiete_jahr: 18000 }],
    zulaessige_miete: { eur_monat: 1290 }, steuer: { halter: 'Privat', steuerart: 'privat (Einkommensteuer)', erklaerung: 'Das Objekt ist privat gehalten.' },
    exit: { exit: [{ frage: 'Halten oder verkaufen?', antwort: 'Halten, die Zehnjahresfrist endet 2034; danach steuerfrei.' }], quelle: 'Pilot-Analyse, Stand 2026-11-01' } },   /* Semikolon wie in echten KI-Texten (2026-003) */
  [ID(3)]: { ok: true, art: 'steckbrief', id: ID(3), kauf: { kaufpreis: 310000 }, miete: { ist_monat: 1100 }, kennzahlen: { bruttorendite_pct: { wert: 4.26 }, dscr: { wert: 1.05 } },
    gesamtbewertung: { score: { name: 'DealPilot-Score', punkte: 58, stufe: { wort: 'Solide' } }, empfehlung: { text: 'Verhandeln', quelle: 'DealPilot-Score', zusatz: 'Zielpreis 285.000 €' } }, stufen: null, verlauf: null }
};

/* ══ A · marktzinsen ══ */
console.log('A  marktzinsen');
{
  const m = BZ.matrix(BZW, [60, 80, 100]);
  const { e, ant } = await ruf('marktzinsen', {});
  ok(e.ok && e.art === 'marktzinsen' && e.zinsen.length === 4 && e.zinsen.map((z) => z.bindung_jahre).join() === '5,10,15,20', 'vier Zinsbindungen 5, 10, 15, 20 Jahre');
  const f = BZW.formel;
  const alle = e.zinsen.every((z) => e.beleihungsauslauf.every((l) => nah(z.soll[l], BZ.zinsFuer(f.bund[z.bindung_jahre], f.aufschlag[z.bindung_jahre], l), 0.001)));
  ok(alle && e.beleihungsauslauf.join() === '60,80,100', 'jeder Satz = zinsFuer des Zinsmodells (Bund + Aufschlag + K + Zuschlag), keine zweite Rechnung');
  ok(e.zinsen.every((z) => e.beleihungsauslauf.every((l) => nah(z.effektiv[l], m.saetze_effektiv[z.bindung_jahre][l], 0.001) && z.effektiv[l] > z.soll[l])), 'Effektivzins aus matrix() und über dem Sollzins');
  ok(e.stand === m.stand && /^\d{2}\.\d{2}\.\d{4}$/.test(e.stand_text) && e.vorlaeufig === false, 'Stand ' + e.stand_text + ' (Tag der Bundesanleihe 10 J.)');
  ok(e.verlauf.wochen.length >= 8 && e.verlauf.wochen.length <= 12 && e.verlauf.monate.length === 13, 'Verlauf: ' + e.verlauf.wochen.length + ' Wochen, ' + e.verlauf.monate.length + ' Monate');
  ok(e.hervorgehoben.bindung_jahre === 10 && e.hervorgehoben.ltv_pct === 80, 'hervorgehoben ohne Objekt: 10 Jahre bei 80 %');
  ok(Array.isArray(e.bestand) && e.bestand.length === 2 && e.bestand[0].objektnummer === '2026-901' && e.bestand[1].objektnummer === '2026-902' && !e.bestand.some((b) => b.objektnummer === '2026-903'),
    'ohne id: Bindungsenden nur im Bestand, das nächste zuerst (2028-06 vor 2030-01), Ankauf und ohne Darlehen nicht');
  ok(e.bestand[0].lage === 'bald' && e.bestand[0].monate_bis_ende === 18 && e.bestand[1].markt_bindung_jahre === 10, 'Bindungsende 06/2028: noch 18 Monate, bald')
  ok(/externe Quelle/.test(e.abgleich) && /maßgeblich/.test(e.abgleich) && /zum Vergleich/.test(e.abgleich) && /indikativ|Indikativ/.test(e.hinweis), 'Abgleich: Netz nur zum Vergleich, DealPilot maßgeblich, indikativ');
  ok(/## Marktzinsen von DealPilot/.test(ant.content[0].text) && /Nächste Bindungsenden/.test(ant.content[0].text), 'Text-Rückfall: Tabelle und Bindungsenden');

  WWW = [];
  const { e: a, ant: aa } = await ruf('marktzinsen', { id: ID(1) });
  const an = a.anschluss, mk = BZ.zinsFuer(f.bund[10], f.aufschlag[10], 80);
  ok(a.ok && an.vorhanden && an.markt.bindung_jahre === 10 && an.markt.ltv_stufe_pct === 80 && nah(an.markt.sollzins_pct, mk, 0.001), 'Anschluss: Marktzins der Bindung 10 J. bei LTV 82 % → Stufe 80 % = ' + an.markt.sollzins_pct + ' %');
  ok(a.beleihungsauslauf.join() === '60,80,100' && a.hervorgehoben.ltv_pct === 80 && a.hervorgehoben.bindung_jahre === 10, 'mit Objekt: Bindung und Beleihung des Objekts hervorgehoben');
  ok(nah(an.differenz_pp, Math.round((mk - 4.0) * 100) / 100, 0.001) && an.zins_objekt_pct === 4, 'Differenz Marktzins minus Zins am Objekt (' + an.differenz_pp + ' Pkt.)');
  ok(nah(an.zinsen_erstes_jahr.mit_marktzins, 150000 * mk / 100, 0.01) && an.zinsen_erstes_jahr.mit_zins_heute === 6000, 'Zinsen erstes Jahr = Restschuld × Zins (150.000 × ' + mk + ' %)');
  ok(WWW.length === 1 && WWW[0].id === ID(1) && WWW[0].aenderungen.zins === an.markt.sollzins_pct && Object.keys(WWW[0].aenderungen).length === 1, 'was_waere_wenn genau einmal, nur mit dem Marktzins');
  ok(an.was_waere_wenn && an.was_waere_wenn.vorher.zins_pct === 4 && an.was_waere_wenn.nachher.zins_pct === an.markt.sollzins_pct && an.was_waere_wenn.gespeichert === false && /nichts geändert/.test(an.was_waere_wenn.text), 'Kennzahlen heute gegen mit Marktzins, nichts gespeichert');
  ok(an.bindung_ende_text === '06/2028' && an.restschuld_bindungsende === 150000 && an.lage === 'bald', 'Ende der Bindung und Restschuld wie gespeichert');
  ok(/### Anschlussfinanzierung/.test(aa.content[0].text) && /Kapitaldienst im Jahr/.test(aa.content[0].text), 'Text-Rückfall der Anschlussfinanzierung');
  ok(a.knoepfe.some((k) => /objekt_zielbild/.test(k.nachricht)) && a.knoepfe.some((k) => /weiteren aktuellen Bauzinsen aus dem Netz/.test(k.nachricht) && /maßgeblich/.test(k.nachricht)), 'Knöpfe: Zielbild und Abgleich mit dem Netz (DealPilot maßgeblich)');

  const { e: g2 } = await ruf('marktzinsen', { id: ID(2) });
  ok(g2.anschluss.markt.ltv_stufe_pct === 60 && g2.beleihungsauslauf.join() === '60,80,100' && g2.anschluss.differenz_pp > 0, 'Objekt mit LTV 58 %: Stufe 60 %, Zins am Objekt 1,6 % liegt unter dem Markt (Differenz positiv)');
  const { e: g4 } = await ruf('marktzinsen', { id: ID(4) });
  ok(g4.ok && g4.anschluss.vorhanden === false && g4.anschluss.fehlt[0].was === 'Darlehen', 'Gegenprobe: ohne Darlehen „fehlt“, nichts geschätzt');
  const { e: fr } = await ruf('marktzinsen', { id: ID(1) }, 'fremd');
  ok(fr.ok === false && fr.gefunden === false, 'Gegenprobe: fremdes Konto sieht das Objekt nicht');
  BZ_AUS = true; const { e: aus } = await ruf('marktzinsen', {}); BZ_AUS = false;
  ok(aus.ok === false && /nicht erreichbar/.test(aus.hinweis), 'Gegenprobe: Zinsmodell nicht erreichbar → ok false, keine Zahl aus dem Gedächtnis');
  const { e: l90 } = await ruf('marktzinsen', { beleihungsauslauf: 92, zinsbindung: 15 });
  ok(l90.beleihungsauslauf.join() === '60,80,90,100' && l90.hervorgehoben.ltv_pct === 90 && l90.hervorgehoben.bindung_jahre === 15, 'Angabe 92 % und 15 Jahre: Spalte 90 % dazu, hervorgehoben');
}

/* ══ B · objekt_zielbild ══ */
console.log('B  objekt_zielbild');
{
  const { e, ant } = await ruf('objekt_zielbild', { id: ID(1) });
  ok(e.ok && e.art === 'zielbild' && e.phase === 'bestand' && e.empfehlung.text === 'Halten und optimieren', 'Bestand: „Halten und optimieren“');
  ok(!/Kaufen|Zielkaufpreis|Zielpreis/.test(JSON.stringify(e).replace(/kein(en)? Zielkaufpreis/g, '')), 'Gegenprobe: Steckbrief trug „Kaufen“, im Bestand steht keine Kaufempfehlung und kein Zielpreis');
  ok(e.miete.ist_monat === 1150 && e.miete.soll_monat === 1340 && e.miete.zielbild_monat === 1500 && e.miete.zulaessig_heute_monat === 1290, 'Miete Ist, Soll, Zielbild und zulässig heute wie gespeichert');
  ok(e.hochrechnung === SG.HOCHRECHNUNG + ' 1 von 2 Soll-Mieten sind eigene Angaben aus dem Reiter Miete.', 'Hochrechnung als Investor mit Hinweis auf eigene Angaben');
  ok(e.stufen && e.stufen.spalten.length === 4 && e.verlauf.length === 3, 'Kennzahlen je Stufe (Ankauf, Heute, Mieterhöhung, Zielbild) und Verlauf');
  ok(e.hebel.map((h) => h.bereich).join() === 'Miete,Finanzierung,Kosten' && /DealPilot-Marktzins/.test(e.hebel[1].markt) && /am Objekt 4,00 %/.test(e.hebel[1].markt), 'Hebel Miete, Finanzierung (mit DealPilot-Marktzins), Kosten');
  ok(e.anschluss && e.anschluss.bindung_jahre === 10 && e.anschluss.zins_objekt_pct === 4, 'Anschluss im Zielbild aus derselben Matrix');
  /* v7370 · ohne festgelegtes Soll/Zielbild kommt als fünfter Knopf „Zielbild festlegen“ (zielbild_festlegen) dazu, mit festgelegtem nicht */
  const zfK = e.knoepfe.filter((k) => /zielbild_festlegen/.test(k.nachricht));
  ok(!e.festgelegt && e.knoepfe.length === 5 && zfK.length === 1 && e.knoepfe.some((k) => /objekt_steuer/.test(k.nachricht)) && e.knoepfe.some((k) => /marktzinsen/.test(k.nachricht)) && e.knoepfe.some((k) => /mietspiegel/.test(k.nachricht)), 'Knöpfe: Steuer, Anschluss, Mietspiegel, Mietleiter und Zielbild festlegen (v7370, Testobjekt ohne festgelegtes Zielbild)');
  ok(/## Ist, Soll und Zielbild/.test(ant.content[0].text) && ant.content[0].text.indexOf(SG.HOCHRECHNUNG) >= 0 && /Halten und optimieren/.test(ant.content[0].text), 'Text-Rückfall mit Hochrechnung und Halten und optimieren');
  const { e: k } = await ruf('objekt_zielbild', { id: ID(3) });
  ok(k.ok && k.phase === 'ankauf' && k.empfehlung.text === 'Verhandeln' && k.fehlt.length === 1 && /Mieterhöhung und Zielbild/.test(k.fehlt[0].was) && k.hochrechnung === null, 'Ankauf: Empfehlung des Scores, ohne Potenzial „fehlt“ und keine Hochrechnung');
  const { e: fr } = await ruf('objekt_zielbild', { id: ID(1) }, 'fremd');
  ok(fr.ok === false && fr.gefunden === false, 'Gegenprobe: fremdes Konto');
  const sbE = JSON.parse(JSON.stringify(STECKBRIEF[ID(1)])); sbE.gesamtbewertung.hebel[1] = 'Finanzierung: Zinsbindung und Auszahlungsdatum eintragen, dann zeigt DealPilot den Termin für die Anschlussfinanzierung';
  const zE = SG.zielbildAus(JSON.parse(JSON.stringify(OBJ[ID(1)])), sbE, BZ.matrix(BZW, [80]), { heute: HEUTE, basis: 'https://app.test' });
  ok(/^Zinsbindung endet 06\/2028 \(noch 18 Monate\)/.test(zE.hebel[1].text) && /DealPilot-Marktzins/.test(zE.hebel[1].markt), 'Hebel „eintragen“, obwohl das Ende gespeichert ist: das gespeicherte Ende 06/2028 nennen (gemessen 2026-039)');
  ok(SG.hochrechnungMiete({}) === SG.HOCHRECHNUNG && SG.hochrechnungMiete({ _potenzial: { zusammenfassung: { wohnungen: [{ soll: 1, soll_herkunft: 'eigene Angabe' }] } } }) === SG.HOCHRECHNUNG + ' Die Soll-Mieten dieses Objekts sind eigene Angaben aus dem Reiter Miete.', 'Hochrechnung: ohne Wohnungen nur der Satz, alle eigen = eigener Zusatz');
}

/* ══ C · objekt_steuer ══ */
console.log('C  objekt_steuer');
{
  const { e, ant } = await ruf('objekt_steuer', { id: ID(1) });
  ok(e.ok && e.art === 'steuer' && e.jahr === 2025 && e.jahre_liste.join() === '2024,2025,2026,2027', 'ohne Jahr das Vorjahr 2025');
  const wf = e.wasserfall, start = wf[0].betrag, ende = wf[wf.length - 1].betrag, minus = wf.filter((x) => x.art === 'minus').reduce((s, x) => s + x.betrag, 0);
  ok(wf[0].name === 'Einnahmen' && start === 14000 && ende === -9000 && nah(start - minus, ende, 0.5), 'Wasserfall: Einnahmen 14.000 minus Gruppen = Ergebnis -9.000 (gespeichert)');
  ok(e.anlage_v.steuerwirkung === 3780 && e.anlage_v.grenzsteuersatz_pct === 42 && e.anlage_v.schuldzinsen === 7100, 'Steuerwirkung 3.780 € Erstattung bei 42 %, Schuldzinsen 7.100 €');
  ok(e.verlauf.length === 4 && e.wendepunkt === 2026 && e.verlustjahre === 1 && nah(e.summen.ergebnis_vv, -4000, 0.01), 'Verlauf vier Jahre, Wendepunkt 2026, ein Verlustjahr');
  ok(e.afa.betrag === 3080 && e.afa.satz_pct === 2 && e.afa.gebaeudeanteil_pct === 70, 'AfA 3.080 € mit 2 % auf 70 % Gebäudeanteil');
  ok(e.einordnung.steuerart === 'privat (Einkommensteuer)' && /persönliche Einkommensteuersatz/.test(e.einordnung.erklaerung), 'Halter privat');
  const g = e.grenze15;
  ok(g.vorhanden && g.frist_ende === '23.12.2027' && g.laeuft === true && g.jahre === '2024 bis 2027' && g.erhaltung_in_frist === 15000 && g.anschaffungsnah_in_anlage_v === 1500 && g.sanierung_am_objekt.betrag === 30000,
    '15-%-Frist bis 23.12.2027, Erhaltung 15.000 € und anschaffungsnah 1.500 € in den Fristjahren, Sanierung 30.000 € brutto');
  ok(/Reiter Investition/.test(g.text) && /§ 6 Abs\. 1 Nr\. 1a EStG/.test(g.text), 'Grenze selbst nur in der App (Reiter Investition), mit Paragraf');
  ok(e.posten.some((p) => p.feld === 'erhaltungsaufwand' && p.betrag === 12000) && e.posten.some((p) => p.feld === 'schuldzinsen'), 'Posten des Jahres (Schuldzinsen, Erhaltung)');
  ok(e.hinweis_text === 'Allgemeine Information, keine Steuerberatung.' && ant.content[0].text.indexOf('Allgemeine Information, keine Steuerberatung.') >= 0, 'Satz „Allgemeine Information, keine Steuerberatung.“');
  ok(/## Steuer 2025/.test(ant.content[0].text) && /Erstattung 3\.780 €/.test(ant.content[0].text), 'Text-Rückfall: Anlage V und Steuerwirkung');
  ok(e.knoepfe.some((k) => /pdf_erstellen/.test(k.nachricht)) && e.knoepfe.some((k) => /jahresabschluss/.test(k.nachricht)), 'Knöpfe: PDF Werbungskosten (erste drei Jahre), Jahresabschluss');
  const { e: j27 } = await ruf('objekt_steuer', { id: ID(1), jahr: 2027 });
  ok(j27.jahr === 2027 && !j27.knoepfe.some((k) => /pdf_erstellen/.test(k.nachricht)), 'Jahr 2027 gewählt, ohne PDF-Knopf (nicht unter den ersten drei Jahren)');
  OBJ[ID(1)].data._tax_overrides = { y2025: { schuldzinsen: 7400 } };
  const { e: alt } = await ruf('objekt_steuer', { id: ID(1) });
  delete OBJ[ID(1)].data._tax_overrides;
  ok(alt.anlage_v.veraltet && alt.anlage_v.veraltet[0].feld === 'schuldzinsen' && /noch nicht eingerechnet/.test(alt.steuer_hinweis), 'geänderter Posten nach dem Speichern: als veraltet gemeldet (jahr.abschluss)');
  const { e: ges } = await ruf('objekt_steuer', { id: ID(2) });
  ok(ges.ok && ges.leer && ges.einordnung.steuerart === 'Gesellschaft (Körperschaftsteuer)' && ges.einordnung.halter === 'Muster Immobilien GmbH' && ges.fehlt[0].was === 'Steuerverlauf', 'Gesellschaft ohne Anlage V: Halter und Steuerart, „fehlt“ statt Zahlen');
  ok(ges.grenze15.vorhanden && ges.grenze15.laeuft === false, 'Kauf 2020: Frist der 15-%-Grenze vorbei');
  const { e: oh } = await ruf('objekt_steuer', { id: ID(3) });
  ok(oh.grenze15.vorhanden === false && oh.grenze15.fehlt[0].was === 'Kaufdatum', 'Gegenprobe: ohne Kaufdatum keine Frist, sondern „fehlt“');
}

/* ══ D · Hochrechnung an jeder Stelle ══ */
console.log('D  Hochrechnung');
{
  const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
  const vis = lies('backend/src/services/mcp/visuell.js');
  ok((vis.match(/require\('\.\/strategie'\)\.hochrechnungMiete\(d\)/g) || []).length === 3, 'visuell.js: Stufen, Ist und Soll im Bestand, Miete des Steckbriefs lesen den Satz aus strategie.js (drei Stellen)');
  ok(/hochrechnung_miete: sb\.miete && sb\.miete\.hochrechnung/.test(lies('backend/src/services/mcp/jahr.js')), 'Objekt-Cockpit trägt die Hochrechnung des Steckbriefs');
  const MS = require(B('services/mcp/mietspiegel.js'));
  const w = MS._wohnung({ ziel_maximum: { bestand_zulaessig_qm: 7.4, neu_max_qm: 8.9, faktor: 1.1, bremse_gilt: true, texte: ['Neuvermietung bis 8,90 €/m²'] } }, 70);
  ok(w.potenzielle_miete && w.potenzielle_miete.hochrechnung === SG.HOCHRECHNUNG, 'mietspiegel: mögliche Miete mit Hochrechnung');
  const md = MS._md({ mietspiegel: { gemeinde: 'Musterstadt', art_text: 'qualifizierter Mietspiegel', werte_in_dealpilot: 'frei' }, anfrage: {}, wohnungen: [w], einschraenkungen: [], fehlende_angaben: [] });
  ok(md.indexOf(SG.HOCHRECHNUNG) >= 0, 'mietspiegel: Text-Rückfall nennt die Hochrechnung');
  const ohne = MS._wohnung({}, 70);
  ok(!ohne.potenzielle_miete, 'Gegenprobe: ohne mögliche Miete keine Hochrechnung');
  ok(/hochrechnung: r\.zeilen\.some\(\(z\) => z\.ziel && z\.ziel\.monat != null\) \? require\('\.\/strategie'\)\.HOCHRECHNUNG/.test(lies('backend/src/services/mcp/mieterhoehung.js')), 'Mietleiter: Hochrechnung, sobald ein Ziel bei Neuvermietung dasteht');
  const EG = require(B('services/mcp/eingabe.js'));
  ok(EG.mietleiterMd({ art: 'mietleiter', adresse: 'Musterweg 3', wohnungen: [], summe: {}, hochrechnung: SG.HOCHRECHNUNG }).indexOf(SG.HOCHRECHNUNG) >= 0, 'Mietleiter: Text-Rückfall nennt die Hochrechnung');
  const aw = lies('backend/src/services/mcp/ui/auswertung.html'), eg = lies('backend/src/services/mcp/ui/eingabe.html'), sg = lies('backend/src/services/mcp/ui/strategie.html');
  ok(/st\.hochrechnung \?/.test(aw) && /b\.hochrechnung \?/.test(aw) && /e\.hochrechnung_miete \?/.test(aw) && /m\.hochrechnung \?/.test(aw), 'Ansicht Steckbrief und Cockpit: Kennzahlen je Stufe, Ist und Soll, Mietentwicklung, Soll-Miete');
  ok(/e\.hochrechnung\) h \+= /.test(eg) && /e\.hochrechnung \? '<div class="hoch">'/.test(sg), 'Ansicht Mietleiter und Zielbild zeigen den Satz');
  ok(/im Bestand mit dem Oberwert der Vergleichsmiete/.test(SG.HOCHRECHNUNG) && /plus 10 %/.test(SG.HOCHRECHNUNG) && !/durchsetzbar|eher der Mittelwert/i.test(SG.HOCHRECHNUNG), 'der Satz sagt nur, wie DealPilot rechnet (v7290: kein Urteil zur Durchsetzbarkeit)');
  const stellen = ['backend/src/services/mcp/visuell.js', 'backend/src/services/mcp/jahr.js', 'backend/src/services/mcp/mietspiegel.js', 'backend/src/services/mcp/mieterhoehung.js'].filter((p) => /im Bestand mit dem Oberwert der Vergleichsmiete/.test(lies(p)));
  ok(!stellen.length, 'EINE Stelle des Satzes (strategie.js), keine Kopie' + (stellen.length ? ': ' + stellen.join(', ') : ''));
}

/* ══ E · Verdrahtung ══ */
console.log('E  Verdrahtung');
{
  const L = V.listeErgaenzen(W.liste());
  for (const nm of ['marktzinsen', 'objekt_zielbild', 'objekt_steuer']) {
    const t = L.filter((x) => x.name === nm);
    ok(t.length === 1 && t[0].annotations.readOnlyHint === true && t[0]._meta.ui.resourceUri === SG.UI_URI && /Wann nehmen/.test(t[0].description) && /Wann nicht/.test(t[0].description), nm + ': einmal in tools/list, nur lesend, Ansicht ' + SG.UI_URI);
    ok(RECHTE.gruppe(nm, 'lesen') === 'lesen' && RECHTE.darf(nm, 'lesen', { lesen: true }) && !RECHTE.darf(nm, 'lesen', {}), nm + ': Rechte wie jedes Lesewerkzeug (Bereich lesen)');
  }
  ok(/IMMER ZUERST bei Bauzinsen/.test(W.finde('marktzinsen').beschreibung) && /zusätzlicher Abgleich/.test(W.finde('marktzinsen').beschreibung), 'Beschreibung marktzinsen: immer zuerst, Netz nur Abgleich');
  const r = V.ressourceLesen(SG.UI_URI, 'https://app.test');
  const html = r && r.contents[0].text || '';
  ok(/DealPilot · Strategie/.test(html) && /--dp-logo-rahmen/.test(html) && /window\.DPB/.test(html) && r.contents[0]._meta.ui.csp.connectDomains.join() === 'https://app.test', 'resources/read: Ansicht mit DealPilot-Kopf, nur dem DealPilot-Logo, Brücke, CSP nur eigener Ursprung');
  ok(V.RESSOURCEN.some((x) => x.uri === SG.UI_URI), 'resources/list führt die Ansicht');
  const al = RPC.ansichtAlias('ui://dealpilot/strategie-v6400.html', 'https://app.test');
  ok(!!(al && al.contents && /DealPilot · Strategie/.test(al.contents[0].text)), 'andere Fassung der Adresse liefert die aktuelle Ansicht (Alias)');
  ok(!/<script[^>]+src=/i.test(html) && !/<link[^>]+href=/i.test(html) && !/@import/.test(html) && !/https?:\/\/(?!app\.test)/.test(html.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')), 'Ansicht ohne externe Skripte, Schriften, Bilder oder Adressen');
  const A = RPC.ANLEITUNG;
  ok(Number(RPC.SERVER_VERSION) >= 6450, 'SERVER_VERSION ab 6450 (' + RPC.SERVER_VERSION + ')');
  ok(/\(17\) Bauzinsen und Marktzinsen je Zinsbindung führt DealPilot selbst: immer zuerst marktzinsen/.test(A) && /nie zuerst das Netz/.test(A) && /weitere Marktzinsen zum Vergleich[^.]*externe Quelle mit Stand/.test(A), 'Anleitung (17): Zinsen zuerst aus DealPilot, Netz nur zum Vergleich');
  ok(/\(11\)[^(]*immer zuerst das Werkzeug mietspiegel, keine Websuche als Wert/.test(A) && /höchstens als Vergleich/.test(A), 'Anleitung (11): Miete zuerst DealPilot, Netz nie als Wert, nur als Vergleich');
  ok(/\(18\) Ankauf, Bestand und Strategie/.test(A) && /objekt_zielbild/.test(A) && /objekt_steuer/.test(A) && /halten und optimieren/.test(A) && A.indexOf(SG.HOCHRECHNUNG) >= 0, 'Anleitung (18): Ankauf, Bestand, Zielbild, Steuer, Hochrechnung');
  ok(!/[–;]/.test(A.split('(17)')[1]), 'Anleitung ab (17) ohne Gedankenstrich und Semikolon');
  const HS = require(B('services/hilfeSuche.js'));
  const lk = (w) => 'https://app.test/?' + new URLSearchParams(w).toString();
  const bz = HS.suchen('Wie hoch sind die aktuellen Bauzinsen?', { frei: new Set(), link: lk });
  ok(bz.werkzeug && bz.werkzeug.name === 'marktzinsen' && bz.extern && bz.extern.abgleich && /zuerst das Werkzeug marktzinsen/.test(bz.extern.hinweis), 'hilfe_suchen „aktuelle Bauzinsen“: Werkzeug marktzinsen, Netz nur Abgleich');
  const zb = HS.suchen('Wie sieht das Zielbild meines Objekts aus?', { frei: new Set(), link: lk });
  ok(zb.werkzeug && zb.werkzeug.name === 'objekt_zielbild', 'hilfe_suchen „Zielbild“: Werkzeug objekt_zielbild');
  const lz = HS.suchen('Was macht der Leitzins der EZB?', { frei: new Set(), link: lk });
  ok(lz.extern && !lz.extern.abgleich && (!lz.werkzeug || lz.werkzeug.name !== 'marktzinsen'), 'Gegenprobe: Leitzins bleibt Websuche (führt DealPilot nicht)');
  const T = await import('file://' + path.join(WURZEL, 'tools', 'claude-pilot-tabelle.mjs').replace(/\\/g, '/'));
  const E = (T.EINTRAEGE || T.default || []);
  const liste = Array.isArray(E) ? E : Object.values(T).find((x) => Array.isArray(x) && x.length > 50) || [];
  ok(['marktzinsen', 'objekt_zielbild', 'objekt_steuer'].every((nm) => liste.some((x) => (x.werkzeuge || []).indexOf(nm) >= 0)), 'Pilot-Tabelle: je ein Eintrag für die drei Werkzeuge');
}

/* ══ F · Kundentext ══ */
console.log('F  Kundentext');
const BSP = {};
{
  BSP.marktzinsen = (await ruf('marktzinsen', {})).e;
  BSP.anschluss = (await ruf('marktzinsen', { id: ID(1) })).e;
  BSP.zielbild = (await ruf('objekt_zielbild', { id: ID(1) })).e;
  BSP.zielbild_ankauf = (await ruf('objekt_zielbild', { id: ID(3) })).e;
  BSP.steuer = (await ruf('objekt_steuer', { id: ID(1) })).e;
  BSP.steuer_leer = (await ruf('objekt_steuer', { id: ID(2) })).e;
  for (const [k, e] of Object.entries(BSP)) {
    const t = JSON.stringify(e).replace(/"(link|nachricht)":"[^"]*"/g, '') + SG.markdown(e);
    const f = [];
    if (/[–—;]/.test(t)) f.push('Gedankenstrich oder Semikolon');
    if (/NaN|undefined|\[object/.test(t)) f.push('NaN/undefined');
    if (/Bundesbank|EZB|\bECB\b|\bMFI\b|ImmobilienScout|Immowelt|Sprengnetter|PriceHubble|Interhyp|Dr\. Klein|Baufi24|Check24/i.test(t)) f.push('Datenquelle oder Anbieter genannt');
    if (/(9,99|3,99) €|Paket \w+ für \d|€ im Monat Abo/.test(t)) f.push('Produktpreis');
    ok(!f.length, k + ': Kundentext sauber' + (f.length ? ' · ' + f.join(', ') : ''));
  }
  const g = JSON.stringify({ x: 'Rendite – hoch; gut' }) + SG.markdown({ ok: true, art: 'zielbild', miete: {}, kennzahlen_heute: {}, hebel: [{ bereich: 'Miete', text: 'a – b' }], fehlt: [] });
  ok(/[–;]/.test(g), 'Gegenprobe: Gedankenstrich im Text wird erkannt');
  ok(SG.hebelListe(['Miete: a – b; c'])[0].text === 'a, b, c', 'Hebeltexte aus dem Speicher werden von „–“ und „;“ befreit');
}

/* ══ H · Browser ══ */
const bilderArg = (process.argv.find((a) => a.startsWith('--bilder=')) || '').slice(9);
const datenArg = (process.argv.find((a) => a.startsWith('--daten=')) || '').slice(8);
async function browser() {
  console.log('H  Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp)');
  const http = await import('node:http'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const res = V.ressourceLesen(SG.UI_URI, 'https://app.test').contents[0], csp = res._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self'; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  let FAELLE = Object.assign({}, BSP), echt = false;
  if (datenArg) { FAELLE = JSON.parse(fs.readFileSync(path.resolve(WURZEL, datenArg), 'utf8')); echt = true; }
  const HOST = (sc, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/message'){window.__nachrichten.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(sc).replace(/</g, '\\u003c')}}},'*');});
</script></body></html>`;
  let ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/([a-z_]+)\/(light|dark)$/.exec(req.url);
    if (m && FAELLE[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(FAELLE[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {}, ausnahmen = [], cspLog = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text)) cspLog.push(m.params.entry.text.slice(0, 90)); });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const js = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const MESS = `(()=>{const d=${D};const m=d.querySelector('.marke');const r=d.documentElement;
return {vw:r.clientWidth,sw:r.scrollWidth,h1:(d.querySelector('h1')||{}).textContent||'',kpis:d.querySelectorAll('.kpi').length,zellen:d.querySelectorAll('td.an').length,linien:d.querySelectorAll('svg.linie').length,
stufen:d.querySelectorAll('.stufe').length,hebel:d.querySelectorAll('.hebel').length,fall:d.querySelectorAll('.fall .bahn').length,jahre:d.querySelectorAll('.jahre .sp').length,hoch:d.querySelectorAll('.hoch').length,fz:d.querySelectorAll('.fehlt .z').length,knoepfe:d.querySelectorAll('[data-k]').length,
wm:!!(m&&m.querySelector('.dp-wm b')),kopf:!!(m&&m.classList.contains('dp-kopf')),logo:(function(){var w=m&&m.querySelector('.dp-wm');if(!w)return false;var bg=getComputedStyle(w).backgroundImage,b=w.getBoundingClientRect();return bg.indexOf('data:image/svg+xml')>=0&&b.width>=60&&b.height>=12})(),
text:d.body.innerText,bg:getComputedStyle(d.body).backgroundColor,hoehe:Math.ceil(r.scrollHeight),csp:window.__csp,fehler:window.__fehler}})()`;
  async function messen(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.marke.dp-kopf') && !${D}.querySelector('.leer:only-child')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 300));
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice(); return m;
  }
  async function foto(name, hoehe, breite) {
    if (!bilderArg) return;
    const ziel = path.resolve(WURZEL, bilderArg); fs.mkdirSync(ziel, { recursive: true });
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.min(Math.max(hoehe + 8, 400), 4000), deviceScaleFactor: 1, mobile: false });
    await new Promise((r) => setTimeout(r, 250));
    const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(ziel, name + '.png'), Buffer.from(b.result.data, 'base64'));
  }
  const maengel = (m) => { const f = []; if (!m || m.fehlt) return ['fehlt']; if (m.csp.length) f.push('CSP ' + m.csp.join(',')); if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(','));
    if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw); if (!m.wm) f.push('Wortmarke fehlt'); if (!m.logo) f.push('Logo fehlt'); if (!m.kopf) f.push('Kopfleiste fehlt');
    if (/[–;]/.test(m.text)) f.push('Gedankenstrich oder Semikolon im Text'); if (/undefined|NaN|\[object/.test(m.text)) f.push('undefined/NaN'); return f; };
  const ERW = echt ? {
    marktzinsen: (m) => m.kpis >= 4 && m.zellen === 1 && m.linien >= 1, anschluss: (m) => m.kpis >= 9 && /Anschlussfinanzierung/i.test(m.text), zielbild: (m) => m.stufen >= 3 && /Halten und optimieren/.test(m.text),
    zielbild_ankauf: (m) => m.stufen >= 3, steuer: (m) => m.fall >= 3 && m.jahre >= 2 && /keine Steuerberatung/.test(m.text), steuer_leer: (m) => /keine Steuerberatung/.test(m.text) } : {
    marktzinsen: (m) => m.kpis === 4 && m.zellen === 1 && m.linien === 2 && /Nächste Bindungsenden/.test(m.text) && /Musterweg 3/.test(m.text),
    anschluss: (m) => m.kpis >= 9 && /Anschlussfinanzierung/i.test(m.text) && /Kapitaldienst im Jahr/.test(m.text) && /06\/2028/.test(m.text),
    zielbild: (m) => m.stufen === 4 && m.hebel === 3 && m.hoch === 1 && /Halten und optimieren/.test(m.text) && !/Kaufen/.test(m.text) && /1\.500 €/.test(m.text),
    zielbild_ankauf: (m) => /Verhandeln/.test(m.text) && m.fz === 1 && m.hoch === 0,
    steuer: (m) => m.fall >= 5 && m.jahre === 4 && /3\.780 €/.test(m.text) && /23\.12\.2027/.test(m.text) && /keine Steuerberatung/.test(m.text),
    steuer_leer: (m) => /Muster Immobilien GmbH/.test(m.text) && m.fz >= 1 };
  try {
    for (const thema of ['light', 'dark']) for (const b of [720, 390]) for (const fall of Object.keys(FAELLE)) {
      if (!ERW[fall]) continue;
      const t = thema === 'dark' ? 'dunkel' : 'hell';
      const m = await messen(fall, thema, b), f = maengel(m);
      ok(!f.length && ERW[fall](m), fall + ' ' + t + ' ' + b + ' px' + (f.length ? ' · ' + f.join('; ') : '') + (ERW[fall](m) ? '' : ' · Inhalt fehlt'));
      await foto(fall + '-' + t + '-' + b, m.hoehe, b);
    }
    const hell = await messen('zielbild', 'light', 720), dunkel = await messen('zielbild', 'dark', 720);
    ok(hell.bg !== dunkel.bg, 'Host-Thema wirkt: hell ' + hell.bg + ', dunkel ' + dunkel.bg);
    await js(`${D}.querySelector('[data-k="0"]').click()`); await new Promise((r) => setTimeout(r, 250));
    const nachr = await js('window.__nachrichten');
    ok(nachr && nachr.length === 1 && Array.isArray(nachr[0].content) && nachr[0].content[0].type === 'text' && /objekt_steuer, id [0-9a-f-]{36}/.test(nachr[0].content[0].text), 'Knopf „Steuer des Objekts“: ui/message mit content als Liste und id');
    await messen('marktzinsen', 'light', 720);
    await js(`${D}.querySelector('[data-k="0"]').click()`); await new Promise((r) => setTimeout(r, 250));
    const n2 = await js('window.__nachrichten');
    ok(n2 && n2.length === 1 && /aus dem Netz ab/.test(n2[0].content[0].text) && /maßgeblich/.test(n2[0].content[0].text), 'Knopf „Weitere Marktzinsen zum Vergleich“: Bitte an den Chat, DealPilot maßgeblich');
    if (!echt) {
      ansicht = fs.readFileSync(B('services/mcp/ui/strategie.html'), 'utf8');
      const g = maengel(await messen('zielbild', 'light', 720));
      ok(g.some((x) => /Logo fehlt/.test(x)), 'Gegenprobe: Ansicht ohne ansichtStil wird ROT (' + g.join('; ') + ')');
      ansicht = res.text.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>');
      const g2 = maengel(await messen('zielbild', 'light', 720));
      ok(g2.some((x) => /^CSP/.test(x)), 'Gegenprobe: Fremdquelle wird von der CSP gesperrt und erkannt');
    }
  } finally { ansicht = res.text; ws.close(); ch.kill(); web.close(); }
}
/* v7380 · Befund Videodreh 10.12.2026 (Lindenallee 14): objekt_zielbild zeigte Soll und Zielbild „nicht hinterlegt“, obwohl zielbild_festlegen sie
   geschrieben hatte, und „zulässig heute 3.600 €“ unter dem Ist von 3.660 €. Felder wie die App, Ist ≤ Soll ≤ Zielbild, zulässig nie unter Ist. */
{
  const ZB = require(B('services/mcp/zielbild.js'));
  const mfh = { einheiten: [
    { nr: '1', wfl: '72', ist: '545', status: 'vermietet', soll: '604,8', soll_ab: '2027-03', ziel_qm: '7,43', ziel_wann: 'bei Mieterwechsel' },
    { nr: '2', wfl: '60', ist: '470', status: 'vermietet', ziel_qm: '8,46' },
    { nr: '5', wfl: '72', ist: '', status: 'leer', ziel_qm: '7,43' }] };
  const d = { _mfh: JSON.stringify(mfh), zb_aktiv: true };
  const mk = () => ({ miete: { ist_monat: 1015, soll_monat: null, soll_ab: null, zielbild_monat: null, zulaessig_heute_monat: 1000.1 }, fehlt: [{ was: 'Mieterhöhung und Zielbild' }], hochrechnung: null,
    festgelegt: ZB.festgelegtAus(d) });
  const o = SG.festgelegtInMiete(mk(), d), mi = o.miete, w = o.festgelegt.wohnungen;
  ok(w[0].ziel_monat === 604.8 && w[0].ziel_nicht_unter_soll, 'v7380 festgelegtAus: Whg. 1 Zielbild 604,80 statt 534,96 (7,43 × 72), nie unter dem Soll');
  ok(w[1].ziel_monat === 507.6 && w[2].ziel_monat === 534.96, 'v7380 festgelegtAus: Whg. 2 Zielbild Neuvermietung 507,60, leere Whg. 5 534,96');
  ok(mi.soll_monat === 1074.8 && mi.zielbild_monat === 1647.36 && mi.soll_ab === '03/2027', 'v7380 objekt_zielbild: Soll ' + mi.soll_monat + ' und Zielbild ' + mi.zielbild_monat + ' aus den Feldern, nicht „nicht hinterlegt“');
  ok(mi.ist_monat <= mi.soll_monat && mi.soll_monat <= mi.zielbild_monat, 'v7380 objekt_zielbild: Ist ≤ Soll ≤ Zielbild');
  ok(mi.zulaessig_heute_monat === 1015 && mi.zulaessig_rechnerisch_monat === 1000.1 && /nicht an/.test(mi.zulaessig_hinweis) && !/[;–]/.test(mi.zulaessig_hinweis), 'v7380 zulässig heute nie unter Ist (1.000,10 → 1.015), mit Hinweis');
  ok(!o.fehlt.length && !!o.hochrechnung, 'v7380 kein „fehlt Mieterhöhung und Zielbild“ mehr, Hochrechnung gesetzt');
  /* Gegenproben: ohne Übernahme bliebe es „nicht hinterlegt“, und ohne Regel stünde zulässig unter Ist */
  const roh = mk();
  ok(roh.miete.soll_monat == null && roh.miete.zulaessig_heute_monat < roh.miete.ist_monat, 'Gegenprobe: der Stand vor festgelegtInMiete ist der Befund (Soll null, zulässig unter Ist)');
  const o2 = SG.festgelegtInMiete({ miete: { ist_monat: 900, zulaessig_heute_monat: 950 }, festgelegt: null }, {});
  ok(o2.miete.zulaessig_heute_monat === 950 && !o2.miete.zulaessig_hinweis, 'Gegenprobe: zulässig über Ist bleibt unverändert');
}

if (!process.argv.includes('--ohne-browser')) await browser();

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
