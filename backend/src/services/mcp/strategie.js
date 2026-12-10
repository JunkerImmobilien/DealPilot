'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/strategie.js — v6450 · DealPilot für Claude: Marktzinsen, Zielbild und Steuer je Objekt
 *
 * Marcel 07.12.2026 abends: „Warum fragt er nach Bauzinsen? Die haben wir doch und können wir in DealPilot direkt abfragen.
 * Vielleicht holt er sich weitere Marktzinsen und gleicht das ab, oder gleicht die ortsübliche Miete ab. Und DealPilot soll auch
 * sagen, wenn er die Miete mit dem Potenzial als Investor hochrechnet. Aus dem Video muss Ankauf, Bestand, Zielbild hervorgehen,
 * das muss der MCP auch können, auch visuell. Und auch die Steuer.“
 *
 * GEMESSEN (wissen/2026-12-07.md, Abschnitt v6450): der Connector hatte KEIN Werkzeug für die Bauzinsen, obwohl DealPilot sie selbst
 * rechnet (services/bauzinsService.js, GET /market-rates/bauzins und /bauzins/matrix, täglicher Takt). hilfe_suchen und Regel (17)
 * schickten Claude bei „Bauzinsen“ sogar ausdrücklich ins Netz. Ankauf (Quick-Check, Bewertung) und Bestand (Steckbrief, Cockpit,
 * Jahresabschluss, Portfolio) hatten Ansichten, Zielbild und Steuer nur als Teil davon.
 *
 * Drei Lesewerkzeuge mit EINER Ansicht ui://dealpilot/strategie-v6450.html und Text für Clients ohne Ansicht:
 *
 *   marktzinsen      Bauzinsen je Zinsbindung (5, 10, 15, 20 Jahre) und Beleihungsauslauf aus DEM Zinsmodell der App
 *                    (bauzinsService.getBauzins + matrix, dieselbe Formel wie der Reiter Finanzierung und die Landing), Soll- und
 *                    Effektivzins, Stand, Verlauf (12 Wochen 10 Jahre bei 80 %, 13 Monate Durchschnitt der Banken). Mit id: die
 *                    Anschlussfinanzierung des Objekts (Zins am Objekt gegen heute, Restschuld und Ende der Bindung wie gespeichert,
 *                    Kennzahlen mit dem heutigen Zins über was_waere_wenn, nichts gespeichert). Ohne id: die nächsten Bindungsenden im Bestand.
 *   objekt_zielbild  Ist, Soll und Zielbild je Objekt aus dem Steckbrief (visuell.objekt_steckbrief: stufen aus _potenzial, Hebel aus
 *                    objektEinordnung.bestandHebel, Halter und Steuerart): Miete, Rendite, DSCR, Wert je Stufe, Hebel Miete,
 *                    Anschlussfinanzierung (mit dem DealPilot-Marktzins), Kosten. Im Bestand „Halten und optimieren“, keine Kaufempfehlung
 *                    und kein Zielkaufpreis (Entscheidung 04.12.2026). Im Ankauf die Empfehlung des Scores wie im Steckbrief.
 *   objekt_steuer    Anlage V eines Jahres aus tax_records (jahr.abschluss: Einnahmen, Posten, Wasserfall, veraltete Posten), Verlauf
 *                    aller Jahre (Ergebnis, Steuerwirkung, Wendepunkt), AfA, Halter und Steuerart (objektEinordnung.steuerEinordnung),
 *                    15-%-Grenze: Frist ab Kaufdatum (§ 6 Abs. 1 Nr. 1a EStG), Sanierung am Objekt, Erhaltung und anschaffungsnahe
 *                    Kosten in der Anlage V der Fristjahre. Die Grenze selbst rechnet nur die App (calc.js, Reiter Investition).
 *
 * HOCHRECHNUNG (Marcel 18.11.2026, Regel mietanker.js v3343): wo der Connector eine Miete mit Potenzial zeigt (Soll, Zielbild,
 * Neuvermietung) statt der Ist-Miete, steht der Satz HOCHRECHNUNG dabei. Diese Datei ist die EINE Stelle des Satzes, visuell.js,
 * jahr.js, mietspiegel.js und mieterhoehung.js lesen ihn von hier.
 *
 * KEINE EIGENE RECHNUNG neben der App. Einzige Zusatzzahlen: Zinsdifferenz in Prozentpunkten, Monate bis zum Ende der Bindung
 * und die Zinsen im ersten Jahr der Anschlussfinanzierung als Restschuld mal Zins (so beschriftet). Keine Datenquellen-Namen,
 * keine Produktpreise. Kundentext ohne Gedankenstrich und Semikolon. Rechte wie jedes Lesewerkzeug (stufe lesen).
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/strategie-v6450.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'strategie.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-strategie', title: 'DealPilot Marktzinsen, Zielbild und Steuer', mimeType: UI_MIME,
  description: 'Bauzinsen je Zinsbindung mit Anschlussfinanzierung, Ist, Soll und Zielbild je Objekt sowie Anlage V mit Steuerwirkung im DealPilot-Design (MCP App).' };
const WERKZEUGE_MIT_ANSICHT = ['marktzinsen', 'objekt_zielbild', 'objekt_steuer'];
const ARTEN = { marktzinsen: true, zielbild: true, steuer: true };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STEUER_HINWEIS = 'Allgemeine Information, keine Steuerberatung.';
const FEHLT = 'fehlt, in DealPilot eintragen';

/** Der EINE Satz zur Investoren-Hochrechnung der Miete (Marcel 07.12.2026, Wortlaut seines Auftrags). */
/* v7290 · Marcel 10.12.2026: kein Urteil, was rechtlich durchsetzbar ist, nur wie DealPilot rechnet */
/* v7410 · Marcel 10.12.2026 („wir rechnen wie ein investor und nehmen das maximum“, „den oberen wert … und darauf dann die 120“,
   „oberwert aber dadrunter auch beschreiben“, „es muss hervorgehen was max geht und was der schnitt und die spanne ist“):
   Neuvermietung = Oberwert × Faktor des Kontos (Vorgabe 120 %), mit Mietpreisbremse Oberwert plus 10 %. Schnitt und Spanne der
   Angebote stehen als Einordnung daneben, sie deckeln nicht. Bis v7410: Marktdurchschnitt nach Abschlag (v7375/v7400).
   Marcel 10.12.2026 („wo wir ortsübliche vergleichsmieten haben die genauer sind … die sollten wir dann nehmen“): Schnitt und Spanne
   aus der genauesten Quelle (Mietspiegel, sonst DealPilot-Näherung), die Angebote im Umkreis nur nachrangig. */
const HOCHRECHNUNG = 'Hochrechnung als Investor: DealPilot rechnet im Bestand mit dem Oberwert der Vergleichsmiete (Kappungsgrenze und Sperrfrist beachtet), bei Neuvermietung mit dem Maximum: ohne Mietpreisbremse 120 % des Oberwerts (Einstellung des Kontos), mit Mietpreisbremse Oberwert plus 10 %. Schnitt und Spanne der Vergleichsmiete (Mietspiegel, sonst DealPilot-Näherung) stehen als Einordnung darunter, die Angebote im Umkreis nachrangig. Der Mittelwert steht nur als Zahl daneben und ist keine Empfehlung.';
/* v7400 · die Regel für jede Antwort zur Miethöhe (Server-Anweisungen Regel 11, Beschreibung mietspiegel, Hinweise der Mietwerkzeuge) */
const INVESTOR_MIETE = 'DealPilot rechnet wie ein Investor (Oberwert im Bestand, bei Neuvermietung das Maximum: 120 % des Oberwerts, mit Mietpreisbremse Oberwert plus 10 %, darunter Schnitt und Spanne aus der genauesten Quelle mit Herkunft, Angebote im Umkreis nur nachrangig). Keine Aussage, was rechtlich durchsetzbar ist, und den Mittelwert nicht als realistischer oder durchsetzbarer darstellen.';
/** Abgleich mit dem Netz: nur als Vergleich, nie als Wert (Regel 11 und 17 der Anleitung). */
const ABGLEICH_ZINS = 'Die DealPilot-Zahl ist maßgeblich. Weitere Marktzinsen aus dem Netz nur zum Vergleich nennen, gekennzeichnet als externe Quelle mit Stand.';
const ABGLEICH_MIETE = 'Die Miete aus DealPilot (Mietspiegel bzw. DealPilot-Näherung) ist maßgeblich. Mieten aus dem Netz nur als Vergleich nennen, nie als Wert übernehmen.';
const METHODE = 'DealPilot-Zinsmodell: Rendite der Bundesanleihe je Laufzeit (Tageswert) plus Aufschlag der Banken (Monatswert) plus Zuschlag je Beleihungsauslauf. '
  + 'Indikative Konditionen, kein Angebot einer Bank.';

let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

/* ── Abhängigkeiten, im Prüfer ersetzbar ─────────────────────────────── */
const STANDARD = {
  abfrage: (sql, p) => require('../../db/pool').query(sql, p),
  heute: () => new Date(),
  bauzins: () => require('../bauzinsService').getBauzins(),
  matrix: (bz, ltv) => require('../bauzinsService').matrix(bz, ltv),
  steckbrief: (ctx, id) => require('./visuell').objekt_steckbrief(ctx, { id: id }),
  wasWaereWenn: (ctx, args) => require('../mcpWerkzeuge').finde('was_waere_wenn').fn(ctx, args),
  verlaufRoh: (uid, z) => require('./jahr').verlaufRoh(uid, z),
  mandanten: (uid) => require('../objektEinordnung').mandantenLesen(uid)
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

/* ── Zahlen ───────────────────────────────────────────────────────────── */
function zahl(v) {   /* Beträge der App: Punkt = Tausender, Komma = Dezimal */
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/\s|€|EUR/gi, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
function dez(v) { if (v == null || v === '') return null; const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; }
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
function json(v) { if (v == null || v === '') return null; if (typeof v === 'object') return v; try { return JSON.parse(v); } catch (e) { return null; } }
const wahr = (x) => x === true || x === 'true';
function eur(x) { return x == null || !Number.isFinite(Number(x)) ? '' : Math.round(Number(x)).toLocaleString('de-DE') + ' €'; }
function pct(x, n) { return x == null || !Number.isFinite(Number(x)) ? '' : Number(x).toFixed(n == null ? 2 : n).replace('.', ',') + ' %'; }
function de(iso) { const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(iso || '')); return m ? (m[3] ? m[3] + '.' + m[2] + '.' + m[1] : m[2] + '/' + m[1]) : (iso || null); }
function adresse(d) { return [d.str, d.hnr].filter(Boolean).join(' ') + (d.plz || d.ort ? ', ' + [d.plz, d.ort].filter(Boolean).join(' ') : ''); }
const sauber = (s) => String(s == null ? '' : s).replace(/\s*[–—]\s*/g, ', ').replace(/;\s*/g, ', ');
function link(basis, id, reiter) { return String(basis || '').replace(/\/+$/, '') + '/?zu=1&obj=' + encodeURIComponent(id) + '&reiter=' + (reiter || 'objekt'); }
const BINDUNGEN = [5, 10, 15, 20];
function bindungNaechste(j) { const x = dez(j); if (!(x > 0)) return 10; return BINDUNGEN.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), 10); }
function ltvStufe(l) { const x = dez(l); if (!(x > 0)) return 80; return Math.max(50, Math.min(110, Math.round(x / 5) * 5)); }
function monateBis(ende, heute) {
  const m = /^(\d{4})-(\d{2})/.exec(String(ende || '')); if (!m) return null;
  return (Number(m[1]) - heute.getUTCFullYear()) * 12 + (Number(m[2]) - 1 - heute.getUTCMonth());
}

/** Hochrechnung für ein Objekt: der Satz und, wo die Soll-Mieten eigene Angaben sind, das dazu (potenzial.js soll_herkunft). */
function hochrechnungMiete(d) {
  const w = (d && d._potenzial && d._potenzial.zusammenfassung && Array.isArray(d._potenzial.zusammenfassung.wohnungen)) ? d._potenzial.zusammenfassung.wohnungen : [];
  const mitSoll = w.filter((x) => x && x.soll != null);
  const eigen = mitSoll.filter((x) => /eigene Angabe/.test(String(x.soll_herkunft || ''))).length;
  let zusatz = null;
  if (eigen && eigen === mitSoll.length) zusatz = 'Die Soll-Mieten dieses Objekts sind eigene Angaben aus dem Reiter Miete.';
  else if (eigen) zusatz = eigen + ' von ' + mitSoll.length + ' Soll-Mieten sind eigene Angaben aus dem Reiter Miete.';
  return HOCHRECHNUNG + (zusatz ? ' ' + zusatz : '');
}

async function objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await D.abfrage('SELECT id, name, seq_no, created_at, updated_at, data, version FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r || !r.rowCount) return null;
  const z = r.rows[0];
  z.data = json(z.data) || {};
  return z;
}
function kopf(z) {
  const d = z.data || {};
  return { id: z.id, bezeichnung: z.name || adresse(d), adresse: adresse(d), objektnummer: z.seq_no || null, objektart: d.objart || null,
    im_bestand: wahr(d._deal_won) && !wahr(d._deal_lost) };
}

/* ══ MARKTZINSEN ══════════════════════════════════════════════════════════ */
/** Rein: Tabelle, Stand, Verlauf aus der Antwort des Zinsmodells und seiner Matrix. */
function zinsTabelle(bz, m) {
  const f = (bz && bz.formel) || {};
  const bindungen = (m.bindungen_jahre || []).filter((b) => BINDUNGEN.indexOf(b) >= 0);
  const ltvs = m.beleihungsauslauf_pct || [];
  const zeilen = bindungen.map((b) => ({ bindung_jahre: b,
    soll: ltvs.reduce((o, l) => { o[l] = m.saetze[b] ? m.saetze[b][l] : null; return o; }, {}),
    effektiv: ltvs.reduce((o, l) => { o[l] = m.saetze_effektiv[b] ? m.saetze_effektiv[b][l] : null; return o; }, {}),
    banken_durchschnitt_effektiv: f.mfi && f.mfi[b] != null ? r2(f.mfi[b]) : null }));
  const v = (bz && bz.verlauf) || {};
  const wochen = (v.wochen || []).filter((w) => w && w.bauzins10 != null).map((w) => ({ bis: w.bis, woche: w.woche, zins: w.bauzins10 }));
  const monate = ((v.monate_je_bindung && v.monate_je_bindung[10]) || v.monate || []).filter((x) => x && x.mfi != null).map((x) => ({ monat: x.monat, zins: r2(x.mfi) }));
  return { bindungen: bindungen, ltv: ltvs, zeilen: zeilen, verlauf: { wochen: wochen, monate: monate,
    wochen_text: 'DealPilot-Bauzins 10 Jahre bei 80 % Beleihung, Wochenmittel (Sollzins)',
    monate_text: 'Durchschnitt neu vergebener Wohnungsbaukredite der Banken, 5 bis 10 Jahre Zinsbindung (effektiv)' } };
}
function satzFuer(m, b, l) { return m.saetze && m.saetze[b] && m.saetze[b][l] != null ? m.saetze[b][l] : null; }
function effFuer(m, b, l) { return m.saetze_effektiv && m.saetze_effektiv[b] && m.saetze_effektiv[b][l] != null ? m.saetze_effektiv[b][l] : null; }

/** Rein: Anschlussfinanzierung eines Objekts aus den gespeicherten Feldern und dem Marktzins. */
function anschlussAus(d, m, heute) {
  const darlehen = zahl(d.d1);
  if (!(darlehen > 0)) return { vorhanden: false, fehlt: [{ was: 'Darlehen', wo: 'Reiter Finanzierung' }] };
  const zinsObj = dez(d.d1z), bindj = dez(d.d1_bindj), ende = d._kpis_bindung_ende || null, rest = zahl(d._kpis_rs_bindung);
  const b = bindungNaechste(bindj), l = ltvStufe(d._kpis_ltv);
  const markt = satzFuer(m, b, l), eff = effFuer(m, b, l);
  const fehlt = [];
  if (zinsObj == null) fehlt.push({ was: 'Zinssatz des Darlehens', wo: 'Reiter Finanzierung' });
  if (!(bindj > 0)) fehlt.push({ was: 'Zinsbindung', wo: 'Reiter Finanzierung' });
  const mon = monateBis(ende, heute);
  return {
    vorhanden: true, darlehen: darlehen, zins_objekt_pct: zinsObj, bindung_jahre: bindj, bindung_ende: ende, bindung_ende_text: ende ? de(ende) : null,
    monate_bis_ende: mon, lage: mon == null ? 'offen' : mon < 0 ? 'abgelaufen' : mon <= 36 ? 'bald' : 'spaeter',
    restschuld_bindungsende: rest, ltv_pct: dez(d._kpis_ltv) != null ? r2(dez(d._kpis_ltv)) : null,
    markt: { bindung_jahre: b, ltv_stufe_pct: l, sollzins_pct: markt, effektiv_pct: eff },
    differenz_pp: markt != null && zinsObj != null ? r2(markt - zinsObj) : null,
    zinsen_erstes_jahr: rest != null && markt != null ? { mit_marktzins: r2(rest * markt / 100), mit_zins_heute: zinsObj != null ? r2(rest * zinsObj / 100) : null,
      text: 'Restschuld am Ende der Zinsbindung mal Zinssatz, ohne Tilgung' } : null,
    fehlt: fehlt
  };
}
function kennzahlenKurz(x) {
  const k = x && x.kennzahlen; if (!k) return null;
  return { kapitaldienst_jahr: r2(k.kapitaldienst_jahr), cashflow_vor_steuer_monat: r2(k.cashflow_vor_steuer_monat), dscr: k.dscr != null ? r2(k.dscr) : null, zins_pct: null };
}

async function marktzinsen(ctx, a) {
  a = a || {};
  let bz;
  try { bz = await D.bauzins(); } catch (e) { bz = null; }
  if (!bz || bz.quelle === 'unavailable') return { ok: false, art: 'marktzinsen', hinweis: 'Das Zinsmodell von DealPilot ist gerade nicht erreichbar. Bitte später erneut fragen.' };
  let z = null;
  if (a.id) {
    z = await objekt(ctx.userId, a.id);
    if (!z) return { ok: false, art: 'marktzinsen', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
    ctx.merkeObjekt && ctx.merkeObjekt(z.id);
  }
  const ltvs = [60, 80, 100];
  const eigenLtv = dez(a.beleihungsauslauf) > 0 ? ltvStufe(a.beleihungsauslauf) : (z ? ltvStufe(z.data._kpis_ltv) : null);
  if (eigenLtv != null && ltvs.indexOf(eigenLtv) < 0) { ltvs.push(eigenLtv); ltvs.sort((x, y) => x - y); }
  const m = D.matrix(bz, ltvs);
  const t = zinsTabelle(bz, m);
  const heute = D.heute();
  const out = { ok: true, art: 'marktzinsen', stand: m.stand, stand_text: de(m.stand), vorlaeufig: bz.quelle === 'static',
    einheit: 'Prozent im Jahr', bindungen: t.bindungen, beleihungsauslauf: t.ltv, zinsen: t.zeilen, verlauf: t.verlauf,
    hervorgehoben: { bindung_jahre: dez(a.zinsbindung) > 0 ? bindungNaechste(a.zinsbindung) : (z ? bindungNaechste(z.data.d1_bindj) : 10), ltv_pct: eigenLtv != null ? eigenLtv : 80 },
    methode: METHODE, abgleich: ABGLEICH_ZINS };
  if (z) {
    const d = z.data, k = kopf(z);
    const an = anschlussAus(d, m, heute);
    Object.assign(out, { objekt: k });
    if (an.vorhanden && an.markt.sollzins_pct != null) {
      let ww = null;
      try { ww = await D.wasWaereWenn(ctx, { id: z.id, aenderungen: { zins: an.markt.sollzins_pct } }); } catch (e) { ww = null; }
      if (ww && ww.ok && ww.vorher && ww.nachher && ww.vorher.ok !== false && ww.nachher.ok !== false) {
        an.was_waere_wenn = { vorher: kennzahlenKurz(ww.vorher), nachher: kennzahlenKurz(ww.nachher), gespeichert: false,
          text: 'Kennzahlen heute, wenn das Darlehen den heutigen DealPilot-Marktzins hätte (Tilgung wie am Objekt). Am Objekt wurde nichts geändert.' };
        if (an.was_waere_wenn.vorher) an.was_waere_wenn.vorher.zins_pct = an.zins_objekt_pct;
        if (an.was_waere_wenn.nachher) an.was_waere_wenn.nachher.zins_pct = an.markt.sollzins_pct;
      }
    }
    out.anschluss = an;
    out.link = link(ctx.basis, z.id, 'finanzierung');
    out.knoepfe = [{ titel: 'Zielbild des Objekts', werkzeug: 'objekt_zielbild', nachricht: 'Zeig mir Ist, Soll und Zielbild von Objekt ' + (k.objektnummer || k.bezeichnung) + ' (objekt_zielbild, id ' + z.id + ').' },
      { titel: 'Weitere Marktzinsen zum Vergleich', nachricht: 'Gleiche die DealPilot-Marktzinsen mit weiteren aktuellen Bauzinsen aus dem Netz ab. Nenne die Netzwerte nur als externe Quelle mit Stand, die DealPilot-Zahl bleibt maßgeblich.' }];
  } else {
    /* ohne id: die nächsten Bindungsenden im Bestand, mit dem Marktzins ihrer Bindung */
    let rows = [];
    try { rows = (await D.abfrage('SELECT id, name, seq_no, data FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no NULLS LAST, created_at', [ctx.userId])).rows || []; } catch (e) { rows = []; }
    const bald = rows.map((r) => Object.assign(r, { data: json(r.data) || {} }))
      .filter((r) => wahr(r.data._deal_won) && !wahr(r.data._deal_lost) && zahl(r.data.d1) > 0 && /^\d{4}-\d{2}/.test(String(r.data._kpis_bindung_ende || '')))
      .map((r) => { const an = anschlussAus(r.data, D.matrix(bz, [ltvStufe(r.data._kpis_ltv)]), heute);
        return { id: r.id, objektnummer: r.seq_no || null, bezeichnung: r.name || adresse(r.data), bindung_ende: an.bindung_ende_text, monate_bis_ende: an.monate_bis_ende, lage: an.lage,
          zins_objekt_pct: an.zins_objekt_pct, marktzins_pct: an.markt.sollzins_pct, markt_bindung_jahre: an.markt.bindung_jahre, differenz_pp: an.differenz_pp, restschuld_bindungsende: an.restschuld_bindungsende }; })
      .sort((p, q) => (p.monate_bis_ende == null ? 9999 : p.monate_bis_ende) - (q.monate_bis_ende == null ? 9999 : q.monate_bis_ende)).slice(0, 8);
    out.bestand = bald;
    out.knoepfe = [{ titel: 'Weitere Marktzinsen zum Vergleich', nachricht: 'Gleiche die DealPilot-Marktzinsen mit weiteren aktuellen Bauzinsen aus dem Netz ab. Nenne die Netzwerte nur als externe Quelle mit Stand, die DealPilot-Zahl bleibt maßgeblich.' }]
      .concat(bald.slice(0, 2).map((b) => ({ titel: 'Anschluss ' + (b.objektnummer || b.bezeichnung), nachricht: 'Rechne die Anschlussfinanzierung für Objekt ' + (b.objektnummer || b.bezeichnung) + ' mit dem heutigen Marktzins (marktzinsen, id ' + b.id + ').' })));
  }
  out.hinweis = 'Bauzinsen aus dem Zinsmodell von DealPilot, Stand ' + de(m.stand) + '. Nenne Sollzins und Effektivzins mit Bindung und Beleihungsauslauf. '
    + ABGLEICH_ZINS + ' Indikativ, kein Angebot einer Bank. Keine Datenquellen nennen.';
  return out;
}

/* ══ ZIELBILD ═════════════════════════════════════════════════════════════ */
function hebelListe(texte) {
  return (texte || []).map((t) => { const m = /^([A-Za-zÄÖÜäöüß ]+):\s*(.*)$/.exec(String(t)); return m ? { bereich: m[1].trim(), text: sauber(m[2]) } : { bereich: 'Hinweis', text: sauber(t) }; });
}
/** Rein: Ansicht Zielbild aus Steckbrief, Objekt und (optional) Marktzinsmatrix. */
function zielbildAus(z, sb, m, opt) {
  opt = opt || {};
  const d = z.data || {}, k = kopf(z);
  const gb = sb.gesamtbewertung || null;
  const bestand = k.im_bestand;
  const mi = sb.miete || {}, kz = sb.kennzahlen || {};
  const wq = (x) => (x && x.wert != null ? r2(x.wert) : null);
  const st = sb.stufen || null;
  const hatPotenzial = !!(st && st.spalten && st.spalten.some((s) => s.key === 'mieterhoehung' || s.key === 'zielbild'));
  const miete = { ist_monat: mi.ist_monat != null ? r2(mi.ist_monat) : null, soll_monat: mi.soll_monat != null ? r2(mi.soll_monat) : null, soll_ab: mi.soll_ab || null,
    zielbild_monat: mi.zielbild_monat != null ? r2(mi.zielbild_monat) : null, vergleichsmiete_je_m2: mi.vergleichsmiete_je_m2 != null ? mi.vergleichsmiete_je_m2 : null,
    vergleichsmiete_quelle: mi.vergleichsmiete_quelle || null, zulaessig_heute_monat: sb.zulaessige_miete ? sb.zulaessige_miete.eur_monat : null,
    stand: mi.potenzial_stand ? de(mi.potenzial_stand) : null };
  const hebel = hebelListe(gb && gb.hebel ? gb.hebel : []);
  /* Hebel Anschlussfinanzierung mit dem DealPilot-Marktzins (dieselbe Matrix wie marktzinsen) */
  let anschluss = null;
  if (m) {
    const an = anschlussAus(d, m, opt.heute || new Date());
    if (an.vorhanden && an.markt.sollzins_pct != null) {
      anschluss = { zins_objekt_pct: an.zins_objekt_pct, marktzins_pct: an.markt.sollzins_pct, bindung_jahre: an.markt.bindung_jahre, ltv_stufe_pct: an.markt.ltv_stufe_pct,
        differenz_pp: an.differenz_pp, bindung_ende: an.bindung_ende_text, restschuld_bindungsende: an.restschuld_bindungsende, stand: opt.zinsStand ? de(opt.zinsStand) : null };
      const text = 'Heute rund ' + pct(an.markt.sollzins_pct) + ' für ' + an.markt.bindung_jahre + ' Jahre bei ' + an.markt.ltv_stufe_pct + ' % Beleihung (DealPilot-Marktzins'
        + (anschluss.stand ? ', Stand ' + anschluss.stand : '') + ')' + (an.zins_objekt_pct != null ? ', am Objekt ' + pct(an.zins_objekt_pct) : '') + '.';
      const fi = hebel.find((h) => /Finanzierung/.test(h.bereich));
      /* bestandHebel liest das Ende der Bindung aus Auszahlung bzw. Kaufdatum (JJJJ-MM-TT). Steht dort „01.2025“, sagt es „eintragen“,
         obwohl die App das Ende gespeichert hat (_kpis_bindung_ende, gemessen 2026-039): dann das gespeicherte Ende nennen. */
      const endeText = an.bindung_ende_text ? 'Zinsbindung endet ' + an.bindung_ende_text + (an.monate_bis_ende != null ? (an.monate_bis_ende >= 0 ? ' (noch ' + an.monate_bis_ende + ' Monate)' : ' (abgelaufen)') : '') + ', Anschlussfinanzierung rechtzeitig vergleichen.' : null;
      if (fi) { fi.markt = text; if (endeText && /eintragen/.test(fi.text)) fi.text = endeText; }
      else hebel.push({ bereich: 'Finanzierung', text: endeText || 'Anschlussfinanzierung vergleichen.', markt: text });
    }
  }
  let empfehlung;
  if (bestand) empfehlung = { text: 'Halten und optimieren', quelle: 'Bestand', zusatz: 'Im Bestand gibt es keine Kaufempfehlung und keinen Zielkaufpreis.' };
  else if (gb && gb.empfehlung) empfehlung = { text: gb.empfehlung.text, quelle: gb.empfehlung.quelle || null, zusatz: gb.empfehlung.zusatz || null };
  else empfehlung = null;
  const score = gb && gb.score ? { name: gb.score.name, punkte: gb.score.punkte, stufe: gb.score.stufe || null } : null;
  const fehlt = [];
  if (!hatPotenzial) fehlt.push({ was: 'Mieterhöhung und Zielbild', wo: 'Reiter Miete, Mieterhöhung und Zielbild öffnen und speichern', link: link(opt.basis, z.id, 'miete') });
  return {
    ok: true, art: 'zielbild', phase: bestand ? 'bestand' : 'ankauf', phase_text: bestand ? 'Bestand' : 'Ankauf',
    id: z.id, bezeichnung: k.bezeichnung, adresse: k.adresse, objektnummer: k.objektnummer, objektart: k.objektart,
    kaufpreis: sb.kauf ? sb.kauf.kaufpreis : null,
    score: score, empfehlung: empfehlung,
    miete: miete, hochrechnung: (miete.soll_monat != null || miete.zielbild_monat != null || hatPotenzial) ? hochrechnungMiete(d) : null,
    kennzahlen_heute: { bruttorendite_pct: wq(kz.bruttorendite_pct), cashflow_vor_steuer_jahr: wq(kz.cashflow_vor_steuer_jahr), cashflow_nach_steuer_jahr: wq(kz.cashflow_nach_steuer_jahr),
      dscr: wq(kz.dscr), ltv_pct: wq(kz.ltv_pct) },
    stufen: st, verlauf: sb.verlauf || null,
    hebel: hebel, anschluss: anschluss,
    steuer: sb.steuer ? { halter: sb.steuer.halter, steuerart: sb.steuer.steuerart, erklaerung: sb.steuer.erklaerung || null } : null,
    /* Exit aus der gespeicherten Pilot-Analyse (KI-Text): Kundentext ohne Gedankenstrich und Semikolon (gemessen 2026-003, 2026-030) */
    exit: sb.exit && Array.isArray(sb.exit.exit) ? { exit: sb.exit.exit.map((x) => ({ frage: sauber(x.frage), antwort: sauber(x.antwort) })), potenzial_text: sb.exit.potenzial_text ? sauber(sb.exit.potenzial_text) : null, quelle: sb.exit.quelle } : null,
    fehlt: fehlt,
    knoepfe: [{ titel: 'Steuer des Objekts', nachricht: 'Zeig mir die Steuer von Objekt ' + (k.objektnummer || k.bezeichnung) + ' mit Anlage V (objekt_steuer, id ' + z.id + ').' },
      { titel: 'Anschlussfinanzierung', nachricht: 'Rechne die Anschlussfinanzierung für Objekt ' + (k.objektnummer || k.bezeichnung) + ' mit dem heutigen Marktzins (marktzinsen, id ' + z.id + ').' },
      { titel: 'Miete mit Mietspiegel abgleichen', nachricht: 'Gleiche die Miete von Objekt ' + (k.objektnummer || k.bezeichnung) + ' mit dem Mietspiegel ab (mietspiegel, id ' + z.id + ').' },
      { titel: 'Mietleiter je Wohnung', nachricht: 'Zeig mir die Mietleiter von Objekt ' + (k.objektnummer || k.bezeichnung) + ' (mieterhoehung_berechnen, id ' + z.id + ').' }],
    link: link(opt.basis, z.id, 'miete'),
    hinweis: (bestand ? 'Objekt im Bestand: keine Kaufempfehlung und kein Zielkaufpreis, sondern halten und optimieren mit den Hebeln. ' : 'Objekt im Ankauf: Empfehlung des Scores wie im Steckbrief. ')
      + 'Ist, Soll und Zielbild aus den in DealPilot gespeicherten Stufen (Reiter Miete, Mieterhöhung und Zielbild) mit Stand. Zahlen unverändert nennen, nichts schätzen. '
      + 'Bei Soll- und Zielmieten den Satz unter hochrechnung dazu sagen. Zeigt die Ansicht die Zahlen, nicht noch einmal als Tabelle schreiben.'
  };
}
/* v7380 · Befund Videodreh 10.12.2026 (Lindenallee 14, 2026-044): nach zielbild_festlegen (3.723 € und 4.382,80 €) zeigte objekt_zielbild
   Soll und Zielbild „nicht hinterlegt“, weil miete nur den gespeicherten Stand der Potenzialanalyse (_potenzial) las, und „zulässig heute
   3.600 €“ unter dem Ist von 3.660 €. Jetzt: die Felder, die zielbild_festlegen schreibt und die App liest (festgelegtAus, Ist ≤ Soll ≤
   Zielbild aus dem Kern), gehen vor. „Zulässig heute“ liegt nie unter dem Ist (Kern zielbildReihe, Soll nie unter Ist). */
function festgelegtInMiete(out, d) {
  const mi = out && out.miete; if (!mi) return out;
  const f = out.festgelegt;
  if (f && f.summe) {
    if (f.summe.soll_monat != null) mi.soll_monat = r2(f.summe.soll_monat);
    if (f.summe.ziel_monat != null) mi.zielbild_monat = r2(f.summe.ziel_monat);
    const ab = f.wohnungen.map((w) => w.soll_ab).filter(Boolean).sort()[0] || null;
    if (ab) mi.soll_ab = ab.slice(5, 7) + '/' + ab.slice(0, 4);
    mi.quelle = 'festgelegt im Objekt (Soll und Zielbild je Wohnung)';
    if (!out.hochrechnung) out.hochrechnung = hochrechnungMiete(d);
    if (Array.isArray(out.fehlt)) out.fehlt = out.fehlt.filter((x) => x.was !== 'Mieterhöhung und Zielbild');
  }
  if (mi.zulaessig_heute_monat != null && mi.ist_monat > 0 && mi.zulaessig_heute_monat < mi.ist_monat - 0.004) {
    let K = null; try { K = require('../rechenkerne').qcKerne().DpMietpotenzial; } catch (e) { K = null; }
    const rh = K && K.zielbildReihe ? K.zielbildReihe({ ist: mi.ist_monat, soll: mi.zulaessig_heute_monat }) : null;
    mi.zulaessig_rechnerisch_monat = mi.zulaessig_heute_monat;
    mi.zulaessig_heute_monat = r2(rh ? rh.soll : mi.ist_monat);
    mi.zulaessig_hinweis = 'Die heutige Miete liegt schon über der Vergleichsmiete (rechnerisch ' + eur(mi.zulaessig_rechnerisch_monat) + '). Eine Senkung setzt DealPilot nicht an, es gilt die heutige Miete.';
  }
  return out;
}
async function objekt_zielbild(ctx, a) {
  const z = await objekt(ctx.userId, (a || {}).id);
  if (!z) return { ok: false, art: 'zielbild', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt && ctx.merkeObjekt(z.id);
  const sb = await D.steckbrief(ctx, z.id);
  if (!sb || sb.ok === false) return { ok: false, art: 'zielbild', hinweis: (sb && sb.hinweis) || 'Steckbrief nicht ladbar.' };
  let m = null, stand = null;
  try { const bz = await D.bauzins(); if (bz && bz.quelle !== 'unavailable') { m = D.matrix(bz, [ltvStufe(z.data._kpis_ltv)]); stand = m.stand; } } catch (e) { m = null; }
  const out = zielbildAus(z, sb, m, { basis: ctx.basis, heute: D.heute(), zinsStand: stand });
  /* v7370 · das festgelegte Soll und Zielbild direkt aus den Feldern (zielbild_festlegen bzw. Reiter Miete). Der gespeicherte Stand der
     Potenzialanalyse (_potenzial) kann älter sein, bis die App das Objekt neu rechnet. */
  try { const f = require('./zielbild').festgelegtAus(z.data || {}); if (f) out.festgelegt = f; } catch (e) { /* nur Auskunft */ }
  /* v7380 · Sanierungspotenzial im Zielbild, nur Hinweis mit Herkunft (keine Kosten, keine Miete nach Sanierung) */
  try { const sa = require('./zielbild').sanierungAus(z.data || {}); if (sa) out.sanierung = sa; } catch (e) { /* nur Auskunft */ }
  festgelegtInMiete(out, z.data || {});   /* v7380 */
  if (out.festgelegt) out.hinweis += ' Unter festgelegt steht das im Objekt festgelegte Soll und Zielbild je Wohnung (direkt aus den Feldern), wörtlich nennen.';
  else if (out.knoepfe) out.knoepfe.push({ titel: 'Zielbild festlegen', nachricht: 'Leg für Objekt ' + (out.objektnummer || z.id) + ' Soll und Zielbild fest (zielbild_festlegen, id ' + z.id + ').' });
  return out;
}

/* ══ STEUER ═══════════════════════════════════════════════════════════════ */
function plusJahre(iso, n) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? (Number(m[1]) + n) + '-' + m[2] + '-' + m[3] : null; }
function jahrWahl(jahre, wunsch, heute) {
  if (wunsch && jahre.indexOf(wunsch) >= 0) return wunsch;
  const hj = heute.getUTCFullYear();
  if (jahre.indexOf(hj - 1) >= 0) return hj - 1;
  if (jahre.indexOf(hj) >= 0) return hj;
  const vor = jahre.filter((j) => j <= hj); return vor.length ? vor[vor.length - 1] : jahre[0];
}
/** Rein: 15-%-Grenze als Frist und gespeicherte Beträge, die Grenze selbst rechnet nur die App. */
function grenze15Aus(d, roh, heute) {
  const kd = String(d.kaufdat || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(kd)) return { vorhanden: false, fehlt: [{ was: 'Kaufdatum', wo: 'Reiter Objekt' }] };
  const ende = plusJahre(kd, 3), kj = Number(kd.slice(0, 4)), ej = Number(ende.slice(0, 4));
  const imFenster = (roh || []).filter((t) => Number(t.year) >= kj && Number(t.year) <= ej);
  const s = (f) => r2(imFenster.reduce((x, t) => x + (zahl(t[f]) || 0), 0));
  const san = zahl(d.san);
  return { vorhanden: true, frist_ende: de(ende), laeuft: ende >= heute.toISOString().slice(0, 10),
    sanierung_am_objekt: san != null && san > 0 ? { betrag: san, art: String(d.san_ust || 'brutto') === 'netto' ? 'netto' : 'brutto' } : null,
    erhaltung_in_frist: s('erhaltungsaufwand'), anschaffungsnah_in_anlage_v: s('anschaffungsnah'), jahre: kj + ' bis ' + ej,
    text: 'Bis ' + de(ende) + ' (drei Jahre ab Kauf) dürfen Instandsetzungen netto 15 % der Gebäude-Anschaffungskosten nicht übersteigen, sonst gehen sie über die AfA '
      + 'statt sofort als Werbungskosten (§ 6 Abs. 1 Nr. 1a EStG). Grenze und Stand rechnet DealPilot im Reiter Investition, Sanierung.' };
}
async function objekt_steuer(ctx, a) {
  a = a || {};
  const z = await objekt(ctx.userId, a.id);
  if (!z) return { ok: false, art: 'steuer', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt && ctx.merkeObjekt(z.id);
  const J = require('./jahr');
  const d = z.data, k = kopf(z), heute = D.heute();
  let roh = [];
  try { roh = await D.verlaufRoh(ctx.userId, z) || []; } catch (e) { roh = []; }
  const jb = json(d._jahre) || {};
  const R = roh.map((t) => J.verlaufZeile(t, jb[String(t.year)]));
  let mand = null; try { mand = await D.mandanten(ctx.userId); } catch (e) { mand = null; }
  const einordnung = require('../objektEinordnung').steuerEinordnung(d, mand);
  const basis = Object.assign({ ok: true, art: 'steuer' }, k, {
    einordnung: { halter: einordnung.halter, steuerart: einordnung.steuerart, steuersatz_pct: einordnung.steuersatz_pct, erklaerung: einordnung.erklaerung || null },
    grenze15: grenze15Aus(d, roh, heute),
    afa: { satz_pct: dez(d.afa_satz), gebaeudeanteil_pct: dez(d.geb_ant) },
    link: link(ctx.basis, z.id, 'steuer'), hinweis_text: STEUER_HINWEIS });
  if (!R.length) {
    return Object.assign(basis, { leer: true, jahre_liste: [], fehlt: [{ was: 'Steuerverlauf', wo: 'Objekt in DealPilot mit dem Reiter Steuer speichern', link: basis.link }],
      hinweis: 'Für dieses Objekt ist noch keine Anlage V gespeichert. Sie entsteht, wenn das Objekt in DealPilot mit dem Reiter Steuer gespeichert wird. ' + STEUER_HINWEIS });
  }
  const jahre = R.map((r) => r.jahr);
  const jahr = jahrWahl(jahre, a.jahr ? Number(a.jahr) : null, heute);
  const sv = R.find((r) => r.jahr === jahr), trJ = roh.find((t) => Number(t.year) === jahr) || null;
  const sch = J.schritte({ punkte: [] }, jb[String(jahr)] || {}, jahr);
  const ab = J.abschluss(z, jahr, roh, trJ, sv, { punkte: [] }, sch, k, ctx.basis);
  const s = (f) => r2(R.reduce((x, r) => x + (r[f] || 0), 0));
  const verlust = R.filter((r) => r.ergebnis_vv < 0);
  const posten = trJ ? ['schuldzinsen', 'afa', 'erhaltungsaufwand', 'anschaffungsnah', 'hausverwaltung', 'steuerber']
    .map((f) => ({ feld: f, name: (require('../mcpWerkzeuge').STEUERPOSTEN || {})[f] || f, betrag: zahl(trJ[f]) != null ? r2(zahl(trJ[f])) : null }))
    .filter((p) => p.betrag) : [];
  basis.afa.betrag = sv.afa; if (sv.afa_sonder_7b) basis.afa.sonder_7b = sv.afa_sonder_7b;
  const pdfJahre = roh.map((t) => Number(t.year)).sort((x, y) => x - y).slice(0, 3);
  return Object.assign(basis, {
    jahr: jahr, jahre_liste: jahre,
    anlage_v: ab.steuer, wasserfall: ab.wasserfall, steuer_hinweis: ab.steuer_hinweis || null, posten: posten,
    verlauf: R.map((r) => ({ jahr: r.jahr, ergebnis_vv: r.ergebnis_vv, steuerwirkung: r.steuerwirkung, stand: r.stand })),
    summen: { einnahmen: s('einnahmen'), werbungskosten: s('werbungskosten'), ergebnis_vv: s('ergebnis_vv'), steuerwirkung: s('steuerwirkung') },
    verlustjahre: verlust.length, wendepunkt: J.wendepunkt(R),
    knoepfe: [{ titel: 'Anderes Jahr', nachricht: 'Zeig mir die Anlage V ' + (jahr > jahre[0] ? jahr - 1 : jahr + 1) + ' von Objekt ' + (k.objektnummer || k.bezeichnung) + ' (objekt_steuer, id ' + z.id + ').' },
      { titel: 'Jahresabschluss ' + jahr, nachricht: 'Führ mich durch den Jahresabschluss ' + jahr + ' für Objekt ' + (k.objektnummer || k.bezeichnung) + ' (jahresabschluss, id ' + z.id + ').' }]
      .concat(pdfJahre.indexOf(jahr) >= 0 ? [{ titel: 'PDF Werbungskosten mit Anlage V', nachricht: 'Erstelle das PDF Werbungskosten mit Anlage V für Objekt ' + (k.objektnummer || k.bezeichnung) + ' (pdf_erstellen, art werbungskosten_anlage_v, id ' + z.id + ').' }] : []),
    hinweis: 'Anlage V ' + jahr + ' aus den in DealPilot gespeicherten Jahreswerten (Einnahmen, Werbungskosten, AfA, Ergebnis, Steuerwirkung). steuerwirkung positiv = Erstattung, negativ = Nachzahlung. '
      + 'Halter und Steuerart unter einordnung nennen. Die 15-%-Grenze nur als Frist und gespeicherte Beträge, die Grenze selbst rechnet DealPilot im Reiter Investition. '
      + 'Zahlen unverändert nennen, nichts schätzen. ' + STEUER_HINWEIS });
}

/* ══ Text für Clients ohne Ansicht ════════════════════════════════════════ */
const zelle = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' ');
function tab(kopfZ, zeilen) { return '| ' + kopfZ.map(zelle).join(' | ') + ' |\n|' + kopfZ.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n'); }
function titel(e, t) { return '## ' + t + ': ' + (e.adresse || e.bezeichnung || '') + (e.objektnummer ? ' (Nr. ' + e.objektnummer + ')' : ''); }
function fehltMd(e) { return e.fehlt && e.fehlt.length ? '**Fehlt, in DealPilot eintragen:**\n' + e.fehlt.map((f) => '- ' + f.was + ' (' + f.wo + ')' + (f.link ? ' [öffnen](' + f.link + ')' : '')).join('\n') : ''; }
function marktzinsenMd(e) {
  const t = ['## Marktzinsen von DealPilot' + (e.stand_text ? ' (Stand ' + e.stand_text + ')' : '')];
  t.push(tab(['Zinsbindung'].concat(e.beleihungsauslauf.map((l) => l + ' % Beleihung')).concat(['Banken im Schnitt (effektiv)']),
    e.zinsen.map((z) => [z.bindung_jahre + ' Jahre'].concat(e.beleihungsauslauf.map((l) => pct(z.soll[l]) + ' (eff. ' + pct(z.effektiv[l]) + ')')).concat([z.banken_durchschnitt_effektiv != null ? pct(z.banken_durchschnitt_effektiv) : '']))));
  const w = e.verlauf.wochen;
  if (w.length) t.push('**Verlauf:** ' + e.verlauf.wochen_text + ': ' + w.slice(-6).map((x) => de(x.bis) + ' ' + pct(x.zins)).join(', ') + '.');
  if (e.anschluss) {
    const a = e.anschluss;
    if (!a.vorhanden) t.push('**Anschlussfinanzierung:** ' + FEHLT + ' (Darlehen, Reiter Finanzierung).');
    else {
      t.push('### Anschlussfinanzierung: ' + (e.objekt.adresse || '') + (e.objekt.objektnummer ? ' (Nr. ' + e.objekt.objektnummer + ')' : ''));
      t.push(tab(['', 'Wert'], [['Zins am Objekt', a.zins_objekt_pct != null ? pct(a.zins_objekt_pct) : FEHLT], ['Ende der Zinsbindung', a.bindung_ende_text || FEHLT],
        ['Restschuld am Ende der Bindung', a.restschuld_bindungsende != null ? eur(a.restschuld_bindungsende) : FEHLT],
        ['DealPilot-Marktzins heute', a.markt.sollzins_pct != null ? pct(a.markt.sollzins_pct) + ' für ' + a.markt.bindung_jahre + ' Jahre bei ' + a.markt.ltv_stufe_pct + ' % Beleihung (eff. ' + pct(a.markt.effektiv_pct) + ')' : ''],
        ['Unterschied', a.differenz_pp != null ? (a.differenz_pp > 0 ? '+' : '') + String(a.differenz_pp).replace('.', ',') + ' Prozentpunkte' : '']]));
      if (a.zinsen_erstes_jahr) t.push('Zinsen im ersten Jahr der Anschlussfinanzierung (' + a.zinsen_erstes_jahr.text + '): ' + eur(a.zinsen_erstes_jahr.mit_marktzins) + ' mit dem Marktzins'
        + (a.zinsen_erstes_jahr.mit_zins_heute != null ? ', ' + eur(a.zinsen_erstes_jahr.mit_zins_heute) + ' mit dem Zins am Objekt' : '') + '.');
      if (a.was_waere_wenn) {
        const v = a.was_waere_wenn.vorher || {}, n = a.was_waere_wenn.nachher || {};
        t.push(tab(['Kennzahl', 'heute (' + pct(v.zins_pct) + ')', 'mit Marktzins (' + pct(n.zins_pct) + ')'], [['Kapitaldienst im Jahr', eur(v.kapitaldienst_jahr), eur(n.kapitaldienst_jahr)],
          ['Cashflow vor Steuer im Monat', eur(v.cashflow_vor_steuer_monat), eur(n.cashflow_vor_steuer_monat)], ['DSCR', v.dscr != null ? String(v.dscr).replace('.', ',') : '', n.dscr != null ? String(n.dscr).replace('.', ',') : '']]));
        t.push(a.was_waere_wenn.text);
      }
      const f = fehltMd(a); if (f) t.push(f);
    }
  }
  if (e.bestand && e.bestand.length) t.push('### Nächste Bindungsenden im Bestand\n\n' + tab(['Objekt', 'Bindung endet', 'Zins am Objekt', 'Marktzins heute', 'Restschuld'],
    e.bestand.map((b) => [(b.objektnummer ? b.objektnummer + ' ' : '') + b.bezeichnung, (b.bindung_ende || '') + (b.monate_bis_ende != null && b.monate_bis_ende >= 0 ? ' (noch ' + b.monate_bis_ende + ' Monate)' : ''),
      b.zins_objekt_pct != null ? pct(b.zins_objekt_pct) : FEHLT, b.marktzins_pct != null ? pct(b.marktzins_pct) + ' (' + b.markt_bindung_jahre + ' J.)' : '', b.restschuld_bindungsende != null ? eur(b.restschuld_bindungsende) : ''])));
  t.push(e.methode);
  t.push('**Abgleich:** ' + e.abgleich);
  if (e.link) t.push('[Reiter Finanzierung öffnen](' + e.link + ')');
  return t.join('\n\n');
}
function zielbildMd(e) {
  const t = [titel(e, 'Ist, Soll und Zielbild')];
  t.push('**' + e.phase_text + '**' + (e.empfehlung ? ': ' + e.empfehlung.text + (e.empfehlung.zusatz ? '. ' + e.empfehlung.zusatz : '') : '')
    + (e.score ? ' · ' + e.score.name + ' ' + e.score.punkte + (e.score.stufe ? ' ' + e.score.stufe.wort : '') : ''));
  const m = e.miete;
  t.push(tab(['Miete im Monat', 'Wert'], [['Ist', m.ist_monat != null ? eur(m.ist_monat) : FEHLT], ['Soll (Mieterhöhung)', m.soll_monat != null ? eur(m.soll_monat) + (m.soll_ab ? ' ab ' + m.soll_ab : '') : 'nicht hinterlegt'],
    ['Zielbild', m.zielbild_monat != null ? eur(m.zielbild_monat) : 'nicht hinterlegt'], ['Zulässig heute (§ 558 BGB)', m.zulaessig_heute_monat != null ? eur(m.zulaessig_heute_monat) + (m.zulaessig_hinweis ? ' (nie unter dem Ist)' : '') : 'mit mietspiegel ermitteln']]));
  if (m.zulaessig_hinweis) t.push(m.zulaessig_hinweis);
  if (e.hochrechnung) t.push('_' + e.hochrechnung + '_');
  const st = e.stufen;
  if (st && st.zeilen && st.zeilen.length) {
    const f = (v, art) => (v == null ? '' : art === 'eur' ? eur(v) : art === 'pct' ? pct(v) : art === 'z2' ? String(r2(v)).replace('.', ',') : String(Math.round(v)));
    t.push('**Kennzahlen je Stufe**' + (st.stand ? ' (Stand ' + de(st.stand) + ')' : '') + '\n\n' + tab(['Kennzahl'].concat(st.spalten.map((s) => s.titel)), st.zeilen.map((r) => [r.kennzahl].concat(st.spalten.map((s) => f(r.werte[s.key], r.einheit))))));
  }
  const kz = e.kennzahlen_heute;
  t.push('Heute: Cashflow vor Steuer ' + (kz.cashflow_vor_steuer_jahr != null ? eur(kz.cashflow_vor_steuer_jahr) : 'nicht hinterlegt') + ' im Jahr, nach Steuer ' + (kz.cashflow_nach_steuer_jahr != null ? eur(kz.cashflow_nach_steuer_jahr) : 'nicht hinterlegt')
    + ', DSCR ' + (kz.dscr != null ? String(kz.dscr).replace('.', ',') : 'nicht hinterlegt') + '.');
  if (e.hebel.length) t.push('**Hebel**\n' + e.hebel.map((h) => '- ' + h.bereich + ': ' + h.text + (h.markt ? ' ' + h.markt : '')).join('\n'));
  if (e.steuer && e.steuer.erklaerung) t.push('**Steuer:** ' + (e.steuer.halter && e.steuer.halter !== 'Privat' ? e.steuer.halter + ', ' : '') + e.steuer.steuerart + '. ' + e.steuer.erklaerung);
  if (e.exit && e.exit.exit && e.exit.exit.length) t.push('**Exit** (' + e.exit.quelle + ')\n' + e.exit.exit.map((x) => '- ' + x.frage + ': ' + x.antwort).join('\n'));
  if (e.festgelegt) {   /* v7370 */
    const f = e.festgelegt, eu = (x) => (x == null ? '' : eur(x));
    t.push('**Festgelegt im Objekt** (' + f.herkunft + ')\n\n' + tab(['Wohnung', 'Ist', 'Soll', 'ab', 'Zielbild', 'wann'], f.wohnungen.map((w) => [w.nr || 'Objekt', w.status === 'leer' ? 'leer' : eu(w.ist_monat),
      eu(w.soll_monat), w.soll_ab ? w.soll_ab.slice(5, 7) + '/' + w.soll_ab.slice(0, 4) : '', w.ziel_monat != null ? eu(w.ziel_monat) + (w.ziel_nicht_unter_soll ? ' (nicht unter dem Soll)' : ' (' + String(w.ziel_qm).replace('.', ',') + ' €/m²)') : '', w.ziel_wann || ''])
      .concat([['Summe', eu(f.summe.ist_monat), eu(f.summe.soll_monat), '', eu(f.summe.ziel_monat), '']])));
  }
  if (e.sanierung) t.push('**' + e.sanierung.text + '**\n' + e.sanierung.gruende.map((g) => '- ' + g.text + ' (' + g.herkunft + ')').join('\n') + '\n\n' + e.sanierung.hinweis);   /* v7380 */
  const fm = fehltMd(e); if (fm) t.push(fm);
  if (e.link) t.push('[Reiter Miete öffnen](' + e.link + ')');
  return t.join('\n\n');
}
function steuerMd(e) {
  const t = [titel(e, 'Steuer' + (e.jahr ? ' ' + e.jahr : ''))];
  const o = e.einordnung;
  t.push('**' + (o.halter && o.halter !== 'Privat' ? o.halter + ', ' : '') + o.steuerart + '**' + (o.erklaerung ? '. ' + o.erklaerung : ''));
  if (e.leer) { const f = fehltMd(e); if (f) t.push(f); t.push(e.hinweis_text); return t.join('\n\n'); }
  if (e.wasserfall) t.push('**Anlage V ' + e.jahr + '**\n\n' + tab(['Posten', 'Betrag'], e.wasserfall.map((w) => [w.name, (w.art === 'minus' ? '- ' : '') + eur(w.betrag)])));
  const a = e.anlage_v || {};
  t.push('Steuerwirkung ' + e.jahr + ': ' + (a.steuerwirkung != null ? (a.steuerwirkung >= 0 ? 'Erstattung ' : 'Nachzahlung ') + eur(Math.abs(a.steuerwirkung)) : 'nicht gespeichert')
    + (a.grenzsteuersatz_pct != null ? ' bei ' + pct(a.grenzsteuersatz_pct, 1) + ' Grenzsteuersatz' : '') + '. Stand ' + (a.stand || 'geplant') + '.');
  if (e.steuer_hinweis) t.push(e.steuer_hinweis);
  t.push('AfA: ' + (e.afa.betrag != null ? eur(e.afa.betrag) : FEHLT) + (e.afa.satz_pct != null ? ' (' + String(e.afa.satz_pct).replace('.', ',') + ' % ' : ' (') + (e.afa.gebaeudeanteil_pct != null ? 'auf den Gebäudeanteil von ' + String(e.afa.gebaeudeanteil_pct).replace('.', ',') + ' %)' : 'Gebäudeanteil fehlt)'));
  t.push('**Verlauf**\n\n' + tab(['Jahr', 'Ergebnis V+V', 'Steuerwirkung'], e.verlauf.map((r) => [r.jahr, eur(r.ergebnis_vv), eur(r.steuerwirkung)])));
  const hj = new Date().getFullYear();
  if (e.verlauf.length && e.verlauf[e.verlauf.length - 1].jahr > hj) t.push('Jahre nach ' + hj + ' sind der Plan aus der Rechnung der App.');
  if (e.wendepunkt) t.push('Ab ' + e.wendepunkt + ' dauerhaft Gewinn aus Vermietung.');
  const g = e.grenze15;
  if (g && g.vorhanden) t.push('**15-%-Grenze:** ' + g.text + (g.sanierung_am_objekt ? ' Sanierung am Objekt: ' + eur(g.sanierung_am_objekt.betrag) + ' (' + g.sanierung_am_objekt.art + ').' : '')
    + ' In der Anlage V ' + g.jahre + ': Erhaltung ' + eur(g.erhaltung_in_frist) + ', anschaffungsnahe Herstellungskosten ' + eur(g.anschaffungsnah_in_anlage_v) + '.');
  t.push(e.hinweis_text);
  if (e.link) t.push('[Reiter Steuer öffnen](' + e.link + ')');
  return t.join('\n\n');
}
function art(e) { return e && typeof e === 'object' && ARTEN[e.art] ? e.art : null; }
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Keine Auswertung.';
  if (e.art === 'marktzinsen') return marktzinsenMd(e);
  if (e.art === 'zielbild') return zielbildMd(e);
  if (e.art === 'steuer') return steuerMd(e);
  return e.hinweis || '';
}

/* ══ Werkzeuge ════════════════════════════════════════════════════════════ */
const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const WERKZEUGE = [
  { name: 'marktzinsen', stufe: 'lesen', fn: marktzinsen, titel: 'Marktzinsen und Anschlussfinanzierung',
    beschreibung: 'Aktuelle BAUZINSEN aus DealPilot: Sollzins und Effektivzins je Zinsbindung (5, 10, 15, 20 Jahre) und Beleihungsauslauf aus dem Zinsmodell der App, mit Stand und Verlauf. '
      + 'Mit id die Anschlussfinanzierung des Objekts: Zins am Objekt gegen den heutigen Marktzins, Ende der Bindung, Restschuld, Kennzahlen mit dem heutigen Zins (nichts gespeichert). '
      + 'Ohne id die nächsten Bindungsenden im Bestand. Mit Ansicht. Kostet nichts. '
      + 'Wann nehmen: IMMER ZUERST bei Bauzinsen, Marktzinsen, Zinsniveau, „was kostet ein Kredit gerade?“, Anschlussfinanzierung, Forward, „lohnt sich Umschulden?“, Zinsbindung wählen. '
      + 'Eine eigene Websuche danach nur als zusätzlicher Abgleich („weitere Marktzinsen zum Vergleich“), gekennzeichnet als externe Quelle mit Stand, die DealPilot-Zahl bleibt maßgeblich. '
      + 'Wann nicht: für die Termine aller Fristen (objekt_termine) oder die Darlehen im Detail (finanzierung_lesen). Kein Angebot einer Bank.',
    parameter: { type: 'object', properties: { id: { type: 'string', description: 'Objekt-UUID aus objekte_liste für die Anschlussfinanzierung, ohne Angabe die Zinsen und die Bindungsenden im Bestand' },
      zinsbindung: { type: 'integer', enum: [5, 10, 15, 20], description: 'hervorgehobene Zinsbindung in Jahren, nur wenn der Nutzer sie nennt' },
      beleihungsauslauf: { type: 'number', description: 'Beleihungsauslauf in Prozent, nur wenn der Nutzer ihn nennt (sonst 60, 80, 100 und der des Objekts)' } },
      additionalProperties: false } },
  { name: 'objekt_zielbild', stufe: 'lesen', fn: objekt_zielbild, titel: 'Ist, Soll und Zielbild',
    beschreibung: 'Strategie eines Objekts von Ankauf über Bestand bis Zielbild: Miete Ist, Soll (Mieterhöhung) und Zielbild, Rendite, DSCR, Cashflow und Wert je Stufe mit Stand, '
      + 'die Hebel Miete, Anschlussfinanzierung (mit dem DealPilot-Marktzins) und Kosten, Halter und Steuerart, Exit. Im Bestand „Halten und optimieren“ ohne Kaufempfehlung, '
      + 'im Ankauf die Empfehlung des Scores. Sagt dazu, wenn eine Miete als Investor hochgerechnet ist. Mit Ansicht. '
      + 'Wann nehmen: bei Zielbild, Strategie, Soll und Ist, „was kann ich aus dem Objekt machen?“, „wo stehe ich und wo will ich hin?“, Potenzial, Optimieren im Bestand. '
      + 'Wann nicht: für den ganzen Steckbrief (objekt_steckbrief), Plan gegen Ist je Jahr (objekt_cockpit) oder die Mietleiter je Wohnung (mieterhoehung_berechnen).',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false } },
  { name: 'objekt_steuer', stufe: 'lesen', fn: objekt_steuer, titel: 'Steuer und Anlage V',
    beschreibung: 'Steuer eines Objekts: Anlage V eines Jahres als Wasserfall (Einnahmen, Werbungskosten je Gruppe, AfA, Ergebnis), Steuerwirkung (Erstattung oder Nachzahlung) mit Grenzsteuersatz, '
      + 'Verlauf aller Jahre mit Wendepunkt, AfA mit Satz und Gebäudeanteil, Halter und Steuerart (privat oder Gesellschaft), Frist der 15-%-Grenze mit Erhaltung und anschaffungsnahen Kosten. Mit Ansicht. '
      + 'Wann nehmen: bei Steuer, Anlage V, Werbungskosten, AfA, Steuerwirkung, „wie viel Steuer spare ich?“, „wann zahle ich Steuer?“, 15-%-Grenze, Halter. '
      + 'Wann nicht: für den Jahresabschluss mit Schritten (jahresabschluss), Belege einzeln (belege_liste) oder Steuer beim Verkauf (objekt_verkauf). Keine Steuerberatung.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID, jahr: { type: 'integer', description: 'Steuerjahr, ohne Angabe das Vorjahr (sonst das laufende Jahr)' } },
      required: ['id'], additionalProperties: false } }
];
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, WERKZEUGE, registrieren, uiHtml, art, markdown,
  marktzinsen, objekt_zielbild, objekt_steuer, zinsTabelle, anschlussAus, zielbildAus, festgelegtInMiete, grenze15Aus, jahrWahl, hochrechnungMiete, hebelListe,
  HOCHRECHNUNG, INVESTOR_MIETE, ABGLEICH_ZINS, ABGLEICH_MIETE, METHODE, STEUER_HINWEIS, FEHLT, _setzeDeps };
