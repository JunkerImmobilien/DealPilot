'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/objektfragen.js — v6410 · DealPilot für Claude: die letzten Lücken „alle Fragen je Objekt“
 *
 * Marcel 07.12.2026: „Dass man für jedes Objekt alle Fragen stellen kann.“ Die Abdeckungsliste in wissen/2026-12-07.md (v6400)
 * nannte vier Lücken. Hier je ein Lesewerkzeug mit Ansicht ui://dealpilot/objektfragen-v6410.html und Text für Clients ohne Ansicht:
 *
 *   objekt_verkauf        Verkauf und Exit: Wertansatz (Gutachten/Bank, maßgebender Wert der App, eigene Angabe der Frage),
 *                         Restschuld heute (Portfolio-Stand der App), Zehnjahresfrist und privates Veräußerungsgeschäft aus DEM Kern
 *                         des Exits in calc.js (js/ueberfuehrung-kern.js frist23, afaBisStichtag, paragraph23, steuer23, gespiegelt),
 *                         Erlös vor und nach Steuer, Vorfälligkeit NUR als Hinweis (§ 490 Abs. 2, § 489 Abs. 1 Nr. 2 BGB).
 *   objekt_termine        Termine und Fristen je Objekt (oder für den ganzen Bestand) ohne Makler-Hub: Zinsbindung je Darlehen
 *                         (_kpis_bindung_ende der App), Mieterhöhung verlangbar ab (_soll_einheiten, dieselbe Quelle wie die
 *                         Erinnerungs-Mail, mieterhoehungErinnerung.js), Ende der Zehnjahresfrist (Kern frist23), 15-%-Frist und
 *                         WEG-Punkte (objektWissen.todos), Befristung des Mietvertrags, Nebenkostenabrechnung (§ 556 Abs. 3 BGB),
 *                         Steuererklärung (§ 149 AO mit § 108 Abs. 3 AO), Grundsteuer (§ 28 GrStG), Erinnerung der App an oder aus,
 *                         v6420 Ablauf des Energieausweises (Feld ea_gueltig_bis aus dem Einlesen, sonst Kernfakten der Unterlagen).
 *   objekt_versicherungen Was zu Versicherungen im Objekt steht: Belege je Jahr (nur Summe und Anzahl), Unterlagen, Ablage (nur
 *                         Ordner und Jahr, keine Dateinamen), Stand der Steuer-Checkliste (mcpWerkzeuge.checklistePunkte), dazu
 *                         welche Policen bei dieser Objektart üblich sind, als Hinweis.
 *   objekt_energie        Energie und Gebäudemodernisierungsgesetz (GModG, vormals GEG, in Kraft 29.07.2026): Energieklasse, Heizung,
 *                         Energieausweis in Unterlagen oder Ablage, Pflichten als Hinweis mit Paragraf: Energieausweis (§ 79 Abs. 3,
 *                         § 80 Abs. 3 bis 5, § 87), Nachrüstpflichten (§ 35, § 69, dieselbe Regel wie haus-check-pdf.js h7),
 *                         Heizung (§§ 71 bis 73 aufgehoben, § 43 bei neuer Öl- oder Gasheizung). Keine Rechtsberatung.
 *
 * KEINE EIGENE RECHNUNG neben der App: gerechnet wird nur im gespiegelten Kern (§ 23) und in objektRechnung.rechnen (Kaufnebenkosten),
 * sonst wird gelesen. Fehlt ein Wert, steht „fehlt, in DealPilot eintragen“ mit dem Sprung an die Stelle der App, nie eine Schätzung.
 * Kundentext ohne Gedankenstrich und Semikolon, keine Datenquellen-Namen. Rechte wie jedes Lesewerkzeug (stufe lesen).
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/objektfragen-v6420.html';   /* v6420 · Ansicht zeigt gültig bis und Wärmeerzeuger des Energieausweises (neuer Inhalt, neue Adresse) */
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'objektfragen.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-objektfragen', title: 'DealPilot Verkauf, Termine, Versicherungen, Energie', mimeType: UI_MIME,
  description: 'Verkauf und Exit, Termine und Fristen, Versicherungen sowie Energie und Pflichten nach dem Gebäudemodernisierungsgesetz je Objekt im DealPilot-Design (MCP App).' };
const WERKZEUGE_MIT_ANSICHT = ['objekt_verkauf', 'objekt_termine', 'objekt_versicherungen', 'objekt_energie'];
const ARTEN = { verkauf: true, termine: true, versicherung: true, energie: true };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STEUER_HINWEIS = 'Allgemeine Information, keine Steuerberatung.';
const RECHT_HINWEIS = 'Allgemeine Information, keine Rechtsberatung.';
const VERS_HINWEIS = 'Allgemeine Information, keine Versicherungsberatung.';
const FEHLT = 'fehlt, in DealPilot eintragen';

let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

/* ── Abhängigkeiten, im Prüfer ersetzbar ─────────────────────────────── */
const STANDARD = {
  abfrage: (sql, p) => require('../../db/pool').query(sql, p),
  heute: () => new Date(),
  kern: () => require('../rechenkerne').ueberfuehrungKern(),
  ablage: (uid, oid) => require('../dateiAblage').liste(uid, oid),
  mandanten: (uid) => require('../objektEinordnung').mandantenLesen(uid),
  erinnerung: (uid) => require('../mieterhoehungErinnerung').stand(uid)
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

/* ── Zahlen und Daten ─────────────────────────────────────────────────── */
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
function iso(d) { return d.toISOString().slice(0, 10); }
function isoTag(v) {   /* JJJJ-MM-TT, TT.MM.JJJJ, JJJJ-MM (Monatserster) → JJJJ-MM-TT */
  const t = String(v == null ? '' : v).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = /^(\d{4})-(\d{1,2})$/.exec(t); if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-01';
  m = /^(\d{1,2})[./](\d{4})$/.exec(t); if (m) return m[2] + '-' + ('0' + m[1]).slice(-2) + '-01';
  return null;
}
function de(isoT) { const s = isoTag(isoT); return s ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : ''; }
function mmjj(isoT) { const s = isoTag(isoT); return s ? s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }
function plusTage(isoT, n) { const s = isoTag(isoT); if (!s) return null; const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n)); return iso(d); }
function plusJahre(isoT, n) { const s = isoTag(isoT); return s ? (+s.slice(0, 4) + n) + s.slice(4) : null; }
function tageBis(isoT, heute) { const s = isoTag(isoT); if (!s) return null; return Math.round((Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - Date.UTC(heute.getUTCFullYear(), heute.getUTCMonth(), heute.getUTCDate())) / 86400000); }
function eur(x) { return x == null || !Number.isFinite(Number(x)) ? FEHLT : Math.round(Number(x)).toLocaleString('de-DE') + ' €'; }
function adresse(d) { return [d.str, d.hnr].filter(Boolean).join(' ') + (d.plz || d.ort ? ', ' + [d.plz, d.ort].filter(Boolean).join(' ') : ''); }
function link(basis, id, reiter, feld) {
  if (!basis || !UUID.test(String(id || ''))) return null;
  return String(basis).replace(/\/+$/, '') + '/?zu=1&obj=' + encodeURIComponent(id) + '&reiter=' + (reiter || 'objekt') + (feld ? '&feld=' + encodeURIComponent(feld) : '');
}
/** Satz für den Kunden: kein Gedankenstrich, kein Semikolon. */
function sauber(t) { return String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, ', ').replace(/,\s*,/g, ','); }

/* ── Objekt lesen ─────────────────────────────────────────────────────── */
async function objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await D.abfrage('SELECT id, name, seq_no, data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r || !r.rowCount) return null;
  const z = r.rows[0];
  z.data = json(z.data) || {};
  return z;
}
function kopf(z) {
  const d = z.data || {};
  const bestand = wahr(d._deal_won) && !wahr(d._deal_lost);
  return { id: z.id, objektnummer: z.seq_no || null, adresse: adresse(d) || z.name || 'Objekt', objektart: d.objart || null,
    baujahr: zahl(d.baujahr), status: bestand ? 'bestand' : (wahr(d._deal_lost) ? 'verloren' : 'ankauf'), im_bestand: bestand };
}
async function spiegelObjekt(userId, id) {
  try {
    const r = await D.abfrage('SELECT payload, erfasst_am FROM portfolio_spiegel WHERE user_id = $1', [userId]);
    const p = r && r.rows && r.rows[0] ? json(r.rows[0].payload) : null;
    const o = p && Array.isArray(p.objekte) ? p.objekte.find((x) => String(x.id) === String(id)) : null;
    return o ? Object.assign({ _stand: r.rows[0].erfasst_am ? String(r.rows[0].erfasst_am instanceof Date ? r.rows[0].erfasst_am.toISOString() : r.rows[0].erfasst_am).slice(0, 10) : null }, o) : null;
  } catch (e) { return null; }
}
async function steuerZeilen(userId, id) {
  try {
    const r = await D.abfrage('SELECT t.year, t.afa, t.afa_sonder_7b, t.marginal_tax_rate FROM tax_records t JOIN objects o ON o.id = t.object_id WHERE t.object_id = $1 AND o.user_id = $2 ORDER BY t.year', [id, userId]);
    return (r && r.rows) || [];
  } catch (e) { return []; }
}
function halterArt(d, mandanten) {
  try { const e = require('../objektEinordnung').steuerEinordnung(d, mandanten); return /^Gesellschaft/.test(e.steuerart) ? 'gesellschaft' : (e.steuerart === 'unbekannt' ? 'unbekannt' : 'privat'); }
  catch (e) { return String(d.halter || 'privat') === 'privat' || !d.halter ? 'privat' : 'unbekannt'; }
}

/* ══ 1 · VERKAUF UND EXIT ═════════════════════════════════════════════════ */
const WERT_TEXT = { ertragswert: 'Ertragswert aus dem Marktbericht', sachwert: 'Sachwert aus dem Marktbericht', vergleichswert: 'Vergleichswert aus dem Marktbericht',
  vergleichswert_m: 'Marktpreisindikation aus Angeboten, kein Verkehrswert', mpi_mit: 'Marktpreisindikation aus Angeboten, kein Verkehrswert',
  mpi_ohne: 'Marktpreisindikation aus Angeboten, kein Verkehrswert', aufteiler: 'Haus als Ganzes (Aufteiler)', gutachten: 'Verkehrswertgutachten',
  bank: 'Bankbewertung', marktbericht: 'DealPilot-Marktbericht', indikation: 'Marktpreisindikation aus Angeboten, kein Verkehrswert', eigene: 'eigene Schätzung' };
/** Wertansatz in der Rangfolge der App (dashboard.js _wertAnsatz v4900): Gutachten/Bank, maßgebender Wert (_wert_anker), sonst Wertangabe. */
function wertAnsatz(d, preisArg) {
  if (preisArg > 0) return { wert: preisArg, art: 'annahme', text: 'deine Annahme in dieser Frage', stand: null };
  let wa = { wert: null, herkunft: null };
  try { wa = require('../objektRechnung').wertangabe(d); } catch (e) { wa = { wert: zahl(d.svwert), herkunft: d.svw_herkunft || null }; }
  if (wa.wert > 0 && (wa.herkunft === 'gutachten' || wa.herkunft === 'bank')) return { wert: wa.wert, art: wa.herkunft, text: WERT_TEXT[wa.herkunft], stand: null };
  const an = json(d._wert_anker);
  if (an && zahl(an.wert) > 0) return { wert: zahl(an.wert), art: an.art || 'anker', text: (WERT_TEXT[an.art] || 'maßgebender Wert der App') + (an.vor_bog ? ' vor besonderen objektspezifischen Grundstücksmerkmalen' : ''), stand: an.datum || null };
  /* eine Wertangabe ohne Herkunft nie (dashboard.js v4900), mit Herkunft nur so beschriftet, wie der Nutzer sie gewählt hat */
  if (wa.wert > 0 && wa.herkunft && WERT_TEXT[wa.herkunft]) return { wert: wa.wert, art: wa.herkunft, text: WERT_TEXT[wa.herkunft], stand: null };
  return null;
}
/** AfA je Kalenderjahr ab AfA-Beginn: Anlage V der App (tax_records), sonst AfA-Grundlage und Satz der App (nur linear). */
function afaSerie(d, zeilen, beginn, bisJahr) {
  const kj = +String(beginn).slice(0, 4);
  const jeJahr = {}; (zeilen || []).forEach((t) => { const a = zahl(t.afa); if (a != null) jeJahr[Number(t.year)] = a + (zahl(t.afa_sonder_7b) || 0); });
  const voll = bisJahr >= kj && Array.from({ length: bisJahr - kj + 1 }, (x, i) => kj + i).every((j) => jeJahr[j] != null);
  if (voll) return { serie: Array.from({ length: bisJahr - kj + 1 }, (x, i) => jeJahr[kj + i]), herkunft: 'Anlage V je Jahr aus DealPilot' };
  const basis = zahl(d._kpis_afa_geb_basis), satz = dez(d._kpis_afa_satz);
  if (String(d._kpis_afa_methode || '') === 'linear' && basis > 0 && satz > 0) {
    const jahr = basis * satz / 100, km = +String(beginn).slice(5, 7);
    return { serie: Array.from({ length: Math.max(0, bisJahr - kj + 1) }, (x, i) => r2(i === 0 ? jahr * (13 - km) / 12 : jahr)),
      herkunft: 'AfA-Grundlage ' + eur(basis) + ' und Satz ' + String(satz).replace('.', ',') + ' % der App (linear)' };
  }
  return null;
}
function verkaufRechnen(z, x) {
  x = x || {};
  const d = z.data || {}, k = kopf(z), heute = x.heute || new Date();
  const stichtag = isoTag(x.verkaufsdatum) || iso(heute);
  const fehlt = [];
  const sp = x.spiegel || null;
  const wert = wertAnsatz(d, x.verkaufspreis);
  const kp = zahl(d.kp);
  const halter = x.halter || 'privat';
  const kaufdat = isoTag(d.kaufdat);
  const L = (r, f) => link(x.basis, z.id, r, f);
  if (!wert) fehlt.push({ was: 'Verkaufspreis bzw. Verkehrswert', wo: zahl(d.svwert) > 0 ? 'Reiter Objekt: beim eingetragenen Wert die Herkunft wählen (Gutachten, Bank, Marktbericht, eigene Schätzung), oder ein Marktbericht'
    : 'Reiter Objekt, Marktwert / Verkehrswert mit Herkunft, oder ein Marktbericht', link: L('objekt', 'svwert') });
  if (!kaufdat) fehlt.push({ was: 'Kaufdatum', wo: 'Reiter Objekt, Kaufdatum', link: L('objekt', 'kaufdat') });
  const rest = sp && zahl(sp.restschuld_eur) != null ? zahl(sp.restschuld_eur) : null;
  if (rest == null && (zahl(d.d1) > 0 || zahl(d.d2) > 0)) fehlt.push({ was: 'Restschuld heute', wo: 'Objekt in DealPilot einmal öffnen und speichern, dann steht der Portfolio-Stand', link: L('finanzierung') });

  /* § 23 EStG aus dem Kern */
  let frist = null, p23 = null, steuer = null, ak = null, afa = null;
  const K = (() => { try { return D.kern(); } catch (e) { return null; } })();
  if (K && kaufdat && halter === 'privat') {
    frist = K.frist23(kaufdat, stichtag);
    if (frist.art === 'steuerpflichtig' && wert) {
      /* Anschaffungskosten = Kaufpreis + Kaufnebenkosten (objektRechnung.rechnen, Sätze wie am Objekt gespeichert) */
      let knk = null;
      try {
        const vorh = {}; ['gest_p', 'notar_p', 'gba_p', 'makler_p'].forEach((f) => { if (d[f] != null && d[f] !== '') vorh[f] = d[f]; });
        const r = require('../objektRechnung').rechnen(Object.assign({}, d, { nkm: d.nkm || '1' }), { erg: { vorhanden: vorh, vom_nutzer: {}, vorschlag: {}, fehlt: [] } });
        knk = r && r.knk ? r.knk : null;
      } catch (e) { knk = null; }
      if (!(kp > 0)) fehlt.push({ was: 'Kaufpreis', wo: 'Reiter Objekt, Kaufpreis', link: L('objekt', 'kp') });
      else if (!knk || !knk.vollstaendig) fehlt.push({ was: 'Kaufnebenkosten (' + (knk ? knk.posten.filter((p) => p.fehlt).map((p) => p.name).join(', ') : 'Sätze') + ')', wo: 'Reiter Investition, Kaufnebenkosten', link: L('investition') });
      else ak = { kaufpreis: kp, nebenkosten: r2(knk.summe), summe: r2(kp + knk.summe) };
      const beginn = isoTag(d.wirtschaftlicher_uebergang) || kaufdat;
      const ser = afaSerie(d, x.steuerZeilen, beginn, +stichtag.slice(0, 4));
      if (ser) afa = { betrag: K.afaBisStichtag({ serie: ser.serie, kaufdat: beginn, stichtag: stichtag }), herkunft: ser.herkunft, beginn: beginn };
      else fehlt.push({ was: 'AfA der Jahre seit dem Kauf', wo: 'Reiter Steuer, AfA und Anlage V speichern', link: L('steuer') });
      if (ak && afa && afa.betrag != null) {
        p23 = K.paragraph23({ kaufdat: kaufdat, stichtag: stichtag, art: 'kauf', kaufpreis: wert.wert, verkehrswert: wert.wert, akPrivat: ak.summe, afaBisher: afa.betrag, werbungskosten: 0 });
        if (p23 && p23.steuerpflichtig) {
          const g = dez(d.grenz) != null ? { pct: dez(d.grenz), quelle: 'Grenzsteuersatz am Objekt' } : (() => {
            const t = (x.steuerZeilen || []).filter((y) => dez(y.marginal_tax_rate) != null).sort((a, b) => Math.abs(a.year - +stichtag.slice(0, 4)) - Math.abs(b.year - +stichtag.slice(0, 4)))[0];
            return t ? { pct: r2(dez(t.marginal_tax_rate) * 100), quelle: 'Grenzsteuersatz der Steuerrechnung ' + t.year } : null; })();
          if (g) { const s = K.steuer23(p23.gewinn, { grenzPct: g.pct }); steuer = { betrag: s.betrag, methode: sauber(s.methode), quelle: g.quelle }; }
          else fehlt.push({ was: 'Grenzsteuersatz', wo: 'Reiter Steuer, persönlicher Steuersatz', link: L('steuer', 'grenz') });
        } else if (p23) steuer = { betrag: 0, methode: p23.unterFreigrenze ? 'Gewinn unter der Freigrenze von 1.000 € (§ 23 Abs. 3 Satz 5 EStG)' : 'kein Gewinn', quelle: null };
      }
    } else if (frist.art === 'frei') steuer = { betrag: 0, methode: 'Zehnjahresfrist abgelaufen, Verkauf steuerfrei (§ 23 Abs. 1 Satz 1 Nr. 1 EStG)', quelle: null };
  }

  /* Darlehen und Vorfälligkeit: nur Hinweis */
  const bind = isoTag(d._kpis_bindung_ende) || null;
  const vorf = [];
  if (zahl(d.d1) > 0 || zahl(d.d2) > 0) {
    if (bind && stichtag < bind) vorf.push('Der Verkauf liegt vor dem Ende der Zinsbindung (' + mmjj(bind) + '). Löst du das Darlehen vorzeitig ab, kann die Bank eine Vorfälligkeitsentschädigung verlangen (§ 490 Abs. 2 BGB). Die Höhe nennt nur die Bank. DealPilot schätzt sie nicht.');
    const ausz = isoTag(d.d1_auszahl) || kaufdat;
    if (ausz && plusJahre(ausz, 10) <= stichtag && (!bind || bind > stichtag)) vorf.push('Seit der Auszahlung sind mehr als zehn Jahre vergangen. Dann lässt sich ein Festzinsdarlehen mit sechs Monaten Frist ohne Entschädigung kündigen (§ 489 Abs. 1 Nr. 2 BGB).');
    if (bind && stichtag >= bind) vorf.push('Die Zinsbindung endet vor dem Verkauf (' + mmjj(bind) + '). Zum Ende der Bindung ist die Ablösung in der Regel ohne Vorfälligkeitsentschädigung möglich.');
    vorf.push('Die Bank löst die Grundschuld erst nach Zahlung der Restschuld. Plane Notar- und Grundbuchkosten für die Löschung ein.');
  }

  const vor = wert && rest != null ? r2(wert.wert - rest) : (wert && !(zahl(d.d1) > 0 || zahl(d.d2) > 0) ? wert.wert : null);
  const nach = vor != null && steuer && steuer.betrag != null ? r2(vor - steuer.betrag) : null;
  let fristText;
  if (halter === 'gesellschaft') fristText = 'Das Objekt gehört einer Gesellschaft. Dort ist ein Verkaufsgewinn immer steuerpflichtig (§ 8 Abs. 2 KStG), die Zehnjahresfrist gilt nur im Privatvermögen. Die Steuer der Gesellschaft rechnet DealPilot im Reiter Steuer.';
  else if (halter === 'unbekannt') fristText = 'Der Halter des Objekts ist in DealPilot nicht eindeutig hinterlegt. Ob die Zehnjahresfrist gilt, hängt davon ab (Privatvermögen oder Gesellschaft).';
  else if (!frist) fristText = 'Ohne Kaufdatum lässt sich die Zehnjahresfrist nicht prüfen.';
  else if (frist.art === 'frei') fristText = 'Die Zehnjahresfrist ist abgelaufen (' + frist.text + '). Ein Verkauf aus dem Privatvermögen ist steuerfrei.';
  else fristText = 'Die Zehnjahresfrist läuft noch. ' + frist.text + ', steuerfrei ab ' + de(plusTage(frist.fristEnde, 1)) + ' (noch ' + frist.restTage.toLocaleString('de-DE') + ' Tage).';

  return Object.assign({ ok: true, art: 'verkauf' }, k, {
    verkaufsdatum: stichtag, verkaufsdatum_text: de(stichtag) + (isoTag(x.verkaufsdatum) ? '' : ' (heute)'), halter: halter,
    wert: wert ? { betrag: wert.wert, herkunft: wert.text, art: wert.art, stand: wert.stand ? de(wert.stand) : null, ist_verkehrswert: /^(gutachten|ertragswert|sachwert|vergleichswert|marktbericht)$/.test(wert.art) } : null,
    kaufpreis: kp, kaufdatum: kaufdat ? de(kaufdat) : null,
    restschuld: rest != null ? { betrag: rest, stand: sp && sp._stand ? de(sp._stand) : null, hinweis: isoTag(x.verkaufsdatum) && x.verkaufsdatum > iso(heute) ? 'Restschuld heute. Bis zum Verkauf sinkt sie mit der Tilgung.' : null } : null,
    restschuld_bindungsende: zahl(d._kpis_rs_bindung), zinsbindung_ende: bind ? mmjj(bind) : null,
    spekulationsfrist: { art: frist ? frist.art : (halter === 'privat' ? 'unbekannt' : halter), frist_ende: frist && frist.fristEnde ? de(frist.fristEnde) : null,
      steuerfrei_ab: frist && frist.fristEnde ? de(plusTage(frist.fristEnde, 1)) : null, rest_tage: frist && frist.restTage != null ? frist.restTage : null, text: fristText },
    anschaffungskosten: ak, afa_bisher: afa ? { betrag: r2(afa.betrag), herkunft: afa.herkunft, ab: de(afa.beginn) } : null,
    gewinn_23: p23 && p23.gewinn != null ? { gewinn: p23.gewinn, fortgefuehrte_ak: r2(p23.fortgefuehrteAK), steuerpflichtig: !!p23.steuerpflichtig, unter_freigrenze: !!p23.unterFreigrenze } : null,
    steuer: steuer, erloes_vor_steuer: vor, erloes_nach_steuer: nach,
    nicht_enthalten: ['Verkaufskosten (Makler, Notar für die Löschung der Grundschuld)', 'Vorfälligkeitsentschädigung', 'aktivierte Sanierungskosten in den Anschaffungskosten'].concat(halter === 'privat' ? [] : ['Steuer der Gesellschaft']),
    finanzierung_hinweise: vorf, exitstrategie: d.exitstr || null,
    fehlt: fehlt,
    knoepfe: [
      { titel: 'Mit anderem Preis rechnen', nachricht: 'Rechne den Verkauf von Objekt ' + (k.objektnummer || z.id) + ' mit einem Verkaufspreis von … € (objekt_verkauf, id ' + z.id + ').' },
      { titel: 'Später verkaufen', nachricht: 'Rechne den Verkauf von Objekt ' + (k.objektnummer || z.id) + ' nach Ablauf der Zehnjahresfrist (objekt_verkauf mit verkaufsdatum, id ' + z.id + ').' },
      { titel: 'Wert und Lage ansehen', nachricht: 'Zeig mir den Marktbericht zu Objekt ' + (k.objektnummer || z.id) + ' (marktbericht_anzeigen, id ' + z.id + ').' },
      { titel: 'Termine und Fristen', nachricht: 'Welche Termine und Fristen hat Objekt ' + (k.objektnummer || z.id) + '? (objekt_termine, id ' + z.id + ')' }
    ],
    link: L('objekt', 'svwert'),
    hinweis_text: STEUER_HINWEIS + ' Erlös und Steuer sind eine Orientierung aus den gespeicherten Werten. Vor einem Verkauf mit dem Steuerberater rechnen.',
    hinweis: 'Verkauf und Exit aus den in DealPilot gespeicherten Werten, Zehnjahresfrist und Gewinn aus dem Rechenkern der App. Zahlen unverändert nennen. '
      + 'Was unter fehlt steht, als „fehlt, in DealPilot eintragen“ nennen, nie schätzen. Vorfälligkeitsentschädigung nur als Hinweis, nie beziffern. Am Ende: ' + STEUER_HINWEIS });
}
async function objekt_verkauf(ctx, a) {
  a = a || {};
  const z = await objekt(ctx.userId, a.id);
  if (!z) return { ok: false, art: 'verkauf', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(z.id);
  const preis = zahl(a.verkaufspreis);
  if (a.verkaufsdatum != null && a.verkaufsdatum !== '' && !isoTag(a.verkaufsdatum)) return { ok: false, art: 'verkauf', hinweis: 'verkaufsdatum als JJJJ-MM-TT angeben.' };
  const [sp, tz, mand] = await Promise.all([spiegelObjekt(ctx.userId, z.id), steuerZeilen(ctx.userId, z.id), D.mandanten(ctx.userId).catch(() => null)]);
  return verkaufRechnen(z, { basis: ctx.basis, heute: D.heute(), spiegel: sp, steuerZeilen: tz, halter: halterArt(z.data, mand),
    verkaufspreis: preis > 0 ? preis : null, verkaufsdatum: a.verkaufsdatum || null });
}

/* ══ 2 · TERMINE UND FRISTEN ═════════════════════════════════════════════ */
/** § 149 Abs. 2 und 3 AO, verschoben nach § 108 Abs. 3 AO (Samstag, Sonntag). Feiertage sind nicht berücksichtigt. */
function wochentagVerschieben(isoT) { let s = isoT; for (let i = 0; i < 3; i++) { const w = new Date(s + 'T00:00:00Z').getUTCDay(); if (w === 0 || w === 6) s = plusTage(s, 1); else break; } return s; }
function abgabefrist(jahr) {
  const ohne = wochentagVerschieben((jahr + 1) + '-07-31');
  const febEnde = iso(new Date(Date.UTC(jahr + 2, 2, 0)));
  const mit = jahr === 2024 ? '2026-04-30' : wochentagVerschieben(febEnde);   /* Art. 97 § 36 Abs. 3 EGAO: Steuerjahr 2024 mit Beratung bis 30.04.2026 */
  return { ohne: ohne, mit: mit };
}
function grundsteuerNaechste(heute) {   /* § 28 Abs. 1 GrStG */
  const j = heute.getUTCFullYear(), h = iso(heute);
  const l = [j + '-02-15', j + '-05-15', j + '-08-15', j + '-11-15', (j + 1) + '-02-15'];
  return l.find((t) => t >= h);
}
function lage(tage) { return tage == null ? 'offen' : (tage < 0 ? 'vorbei' : (tage <= 62 ? 'bald' : 'spaeter')); }
/* v6420 · Energieausweis: gültig bis, Baujahr des Wärmeerzeugers und Energieträger. Seit v6420 schreibt das Einlesen sie in eigene Felder
   (dokument-import.js ZIEL, mcp/dokumente.js). Ältere Objekte tragen sie nur als Kernfakten der Unterlagen (_dok_auswertung.dokumente[].fakten,
   object-actions.js _dokFakten seit v5610f, „gültig bis TT.MM.JJJJ“, „Wärmeerzeuger Baujahr JJJJ“, „Energieträger …“), daraus als Rückfall. */
function ausweisAus(d) {
  d = d || {};
  const o = { gueltig_bis: isoTag(d.ea_gueltig_bis), baujahr_waermeerzeuger: null, energietraeger: d.ea_energietraeger ? String(d.ea_energietraeger).trim().slice(0, 80) : null, quelle: null };
  const bj = zahl(d.ea_bj_waermeerzeuger); if (bj >= 1900 && bj <= 2100) o.baujahr_waermeerzeuger = Math.round(bj);
  if (o.gueltig_bis || o.baujahr_waermeerzeuger || o.energietraeger) o.quelle = 'eingelesener Energieausweis';
  const aus = json(d._dok_auswertung) || {};
  const doks = (Array.isArray(aus.dokumente) ? aus.dokumente : []).filter((y) => y && !y.entfernt && /energieausweis/i.test(String(y.typ || '') + ' ' + String(y.label || '')) && Array.isArray(y.fakten));
  doks.reverse().forEach((y) => {   /* der zuletzt gelesene Ausweis zuerst */
    let neu = false;
    y.fakten.forEach((f) => {
      const t = String(f || '');
      let m = /^gültig bis\s+(.+)$/i.exec(t); if (m && !o.gueltig_bis && isoTag(m[1].trim())) { o.gueltig_bis = isoTag(m[1].trim()); neu = true; }
      m = /^Wärmeerzeuger Baujahr\s+(\d{4})/.exec(t); if (m && !o.baujahr_waermeerzeuger) { o.baujahr_waermeerzeuger = +m[1]; neu = true; }
      m = /^Energieträger\s+(.+)$/.exec(t); if (m && !o.energietraeger) { o.energietraeger = m[1].trim().slice(0, 80); neu = true; }
    });
    if (neu && !o.quelle) o.quelle = 'Unterlagen, Energieausweis';
  });
  return o;
}
function termineAus(z, x) {
  x = x || {};
  const d = z.data || {}, k = kopf(z), heute = x.heute || new Date(), hj = heute.getUTCFullYear();
  const L = (r, f) => link(x.basis, z.id, r, f);
  const T = [];
  const add = (t) => { const tg = t.datum ? tageBis(t.datum, heute) : null; T.push(Object.assign({ objekt_id: z.id, objekt: k.adresse, objektnummer: k.objektnummer }, t, { was: sauber(t.was), tage: tg, lage: t.lage || lage(tg), datum_text: t.datum_text || (t.datum ? de(t.datum) : null) })); };
  const fehlt = [];
  /* Finanzierung: Ende der Zinsbindung, wie die App es speichert */
  const dar = zahl(d.d1) > 0, dar2 = zahl(d.d2) > 0;
  if (dar) {
    const b = isoTag(d._kpis_bindung_ende) || isoTag(d.d1_bind_bis);
    if (b) add({ art: 'Finanzierung', datum: b, datum_text: mmjj(b), was: 'Darlehen I: Zinsbindung endet' + (zahl(d._kpis_rs_bindung) != null ? ', Restschuld dann ' + eur(zahl(d._kpis_rs_bindung)) : '') + '. Anschlussfinanzierung rund ein bis zwei Jahre vorher prüfen.',
      quelle: 'Reiter Finanzierung', link: L('finanzierung') });
    else fehlt.push({ was: 'Ende der Zinsbindung Darlehen I', wo: 'Reiter Finanzierung, Zinsbindung und Auszahlung', link: L('finanzierung') });
  }
  if (dar2) {
    const b2 = isoTag(d.d2_bind_bis) || (isoTag(d.d2_auszahl) && zahl(d.d2_bindj) > 0 ? plusJahre(isoTag(d.d2_auszahl), zahl(d.d2_bindj)) : null);
    if (b2) add({ art: 'Finanzierung', datum: b2, datum_text: mmjj(b2), was: 'Darlehen II: Zinsbindung endet.', quelle: 'Reiter Finanzierung', link: L('finanzierung') });
    else fehlt.push({ was: 'Ende der Zinsbindung Darlehen II', wo: 'Reiter Finanzierung', link: L('finanzierung') });
  }
  /* weitere Darlehen, 15-%-Frist, WEG, Mieten des Jahres: objektWissen.todos (dieselbe Liste wie portfolio_todos) */
  let todos = [];
  try { todos = require('../objektWissen').todos(d, { heute: heute }); } catch (e) { todos = []; }
  todos.forEach((t) => {
    if (t.art === 'Daten' || t.art === 'Unterlagen beim Amt' || t.art === 'Unterlagen') return;
    if (t.art === 'Finanzierung' && /^Darlehen (I|II):/.test(t.was)) return;   /* oben aus dem gespeicherten Ende */
    if (t.art === 'Miete') return;   /* unten aus _soll_einheiten, alle Termine */
    const dt = isoTag(t.faellig);
    add({ art: t.art, datum: dt, datum_text: dt ? null : (t.faellig || null), was: String(t.was).replace(/ - /g, ', '), quelle: t.quelle || null, link: t.art === 'Steuer' ? L('investition') : L('objekt') });
  });
  /* Mieterhöhung verlangbar ab: _soll_einheiten (App, mietpotenzial-kern mhTermine), wie die Erinnerungs-Mail */
  const se = json(d._soll_einheiten);
  (se && Array.isArray(se.einheiten) ? se.einheiten : []).forEach((e, i) => {
    if (!e || e.status === 'leer') return;
    const va = isoTag(e.verlangbar_ab);
    if (!va) return;
    const plus = zahl(e.soll_monat) != null && zahl(e.ist_monat) != null ? r2(zahl(e.soll_monat) - zahl(e.ist_monat)) : null;
    if (plus != null && plus <= 0) return;
    add({ art: 'Miete', datum: va, datum_text: mmjj(va), lage: va <= iso(heute) ? 'jetzt' : null,
      was: 'Mieterhöhung verlangen' + (e.nr ? ', Whg ' + e.nr : (se.einheiten.length > 1 ? ', Einheit ' + (i + 1) : '')) + (plus != null ? ', plus ' + eur(plus) + ' im Monat' : '')
        + (isoTag(e.wirksam_ab) ? ', wirksam ab ' + mmjj(e.wirksam_ab) : '') + ' (§ 558 BGB).', quelle: 'Mieterhöhung der App, Stand ' + (se.stand ? de(se.stand) : 'unbekannt'), link: L('miete', 'mv-erh-host') });
  });
  /* v6420 · Ablauf des Energieausweises (§ 79 Abs. 3 GModG: zehn Jahre gültig), aus dem eingelesenen Ausweis */
  const ea = ausweisAus(d);
  if (ea.gueltig_bis) {
    const abgelaufen = ea.gueltig_bis < iso(heute);
    add({ art: 'Energie', datum: ea.gueltig_bis,
      was: (abgelaufen ? 'Energieausweis ist abgelaufen am ' : 'Energieausweis läuft ab am ') + de(ea.gueltig_bis) + '. Für Verkauf oder Neuvermietung brauchst du danach einen neuen Ausweis (§ 80 Abs. 3 bis 5 GModG, gültig zehn Jahre nach § 79 Abs. 3 GModG).',
      quelle: ea.quelle, link: L('objekt', 'ds2_energie') });
  } else {
    const aw = json(d._dok_auswertung) || {};
    if ((Array.isArray(aw.dokumente) ? aw.dokumente : []).some((y) => y && !y.entfernt && /energieausweis/i.test(String(y.typ || '') + ' ' + String(y.label || ''))))
      fehlt.push({ was: 'Energieausweis gültig bis', wo: 'Energieausweis erneut einlesen, DealPilot übernimmt das Datum', link: L('objekt'), werkzeug: 'unterlagen_hochladen', argumente: { id: z.id } });
  }
  /* Befristung des Mietvertrags */
  const bef = isoTag(d.mv_befristet_bis);
  if (bef) add({ art: 'Miete', datum: bef, was: 'Befristeter Mietvertrag endet.', quelle: 'Reiter Miete', link: L('miete') });
  /* Zehnjahresfrist § 23 EStG */
  const kaufdat = isoTag(d.kaufdat), halter = x.halter || 'privat';
  if (k.im_bestand) {
    if (!kaufdat) fehlt.push({ was: 'Kaufdatum', wo: 'Reiter Objekt, Kaufdatum', link: L('objekt', 'kaufdat') });
    else if (halter === 'privat') {
      let f = null; try { f = D.kern().frist23(kaufdat, iso(heute)); } catch (e) { f = null; }
      if (f && f.fristEnde) add({ art: 'Steuer', datum: plusTage(f.fristEnde, 1), was: f.art === 'frei' ? 'Verkauf steuerfrei seit diesem Tag (§ 23 EStG, Zehnjahresfrist ab Kaufvertrag).' : 'Verkauf steuerfrei ab diesem Tag (§ 23 EStG, Zehnjahresfrist ab Kaufvertrag).',
        lage: f.art === 'frei' ? 'erledigt' : null, quelle: 'Kaufdatum ' + de(kaufdat) + ', Rechenkern der App', link: L('objekt', 'kaufdat') });
    }
  }
  /* Bestand: Nebenkostenabrechnung, Steuererklärung, Grundsteuer */
  if (k.im_bestand) {
    const vermietet = zahl(d.nkm) > 0 || (se && Array.isArray(se.einheiten) && se.einheiten.some((e) => e && e.status === 'vermietet'));
    const kj = kaufdat ? +kaufdat.slice(0, 4) : null;
    if (vermietet && kj != null && kj <= hj - 1) add({ art: 'Miete', datum: hj + '-12-31', was: 'Nebenkostenabrechnung ' + (hj - 1) + ' an die Mieter, spätestens zwölf Monate nach Ende des Abrechnungszeitraums (§ 556 Abs. 3 BGB, bei Abrechnung nach Kalenderjahr). Danach sind Nachforderungen in der Regel ausgeschlossen.',
      quelle: 'Gesetz', link: L('bewirtschaftung') });
    const jb = json(d._jahre) || {};
    [hj - 1, hj].forEach((j) => {
      if (kj != null && kj > j) return;
      const st = (jb[String(j)] && jb[String(j)].steuer_status) || 'geplant';
      const f = abgabefrist(j);
      const erledigt = /erkl|bescheid/i.test(st);
      add({ art: 'Steuer', datum: f.ohne, lage: erledigt ? 'erledigt' : null,
        was: 'Steuererklärung ' + j + ' abgeben (§ 149 Abs. 2 AO). Mit Steuerberater gilt ' + de(f.mit) + ' (§ 149 Abs. 3 AO). Stand in DealPilot: ' + (erledigt ? (/bescheid/i.test(st) ? 'Bescheid da' : 'erklärt') : 'noch nicht als erklärt markiert') + '.',
        quelle: 'Gesetz, Stand je Jahr aus DealPilot', link: L('steuer') });
    });
    const gst = zahl(d.grundsteuer);
    const gn = grundsteuerNaechste(heute);
    add({ art: 'Steuer', datum: gn, was: 'Grundsteuer fällig, je ein Viertel am 15.02., 15.05., 15.08. und 15.11. (§ 28 Abs. 1 GrStG), außer die Gemeinde hat Jahreszahlung festgesetzt.'
      + (gst > 0 ? ' Am Objekt hinterlegt: ' + eur(gst) + ' im Jahr.' : ''), quelle: 'Gesetz', link: L('bewirtschaftung') });
    if (!(gst > 0)) fehlt.push({ was: 'Grundsteuer im Jahr', wo: 'Reiter Bewirtschaftung, Grundsteuer', link: L('bewirtschaftung') });
  }
  return { termine: T, fehlt: fehlt, kopf: k };
}
async function objekt_termine(ctx, a) {
  a = a || {};
  const heute = D.heute();
  let zeilen;
  if (a.id) {
    const z = await objekt(ctx.userId, a.id);
    if (!z) return { ok: false, art: 'termine', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
    ctx.merkeObjekt(z.id); zeilen = [z];
  } else {
    const r = await D.abfrage('SELECT id, name, seq_no, data FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no NULLS LAST, created_at', [ctx.userId]);
    zeilen = ((r && r.rows) || []).map((z) => Object.assign(z, { data: json(z.data) || {} })).filter((z) => wahr(z.data._deal_won) && !wahr(z.data._deal_lost));
    if (!zeilen.length) return { ok: false, art: 'termine', leer: true, hinweis: 'Im Bestand ist kein Objekt. Termine je Objekt gibt es mit id.' };
  }
  const mand = await D.mandanten(ctx.userId).catch(() => null);
  let erin = null; try { erin = await D.erinnerung(ctx.userId); } catch (e) { erin = null; }
  const alle = [], fehlt = [];
  zeilen.forEach((z) => { const t = termineAus(z, { basis: ctx.basis, heute: heute, halter: halterArt(z.data, mand) }); alle.push(...t.termine); t.fehlt.forEach((f) => fehlt.push(Object.assign({ objekt: t.kopf.adresse }, f))); });
  const rang = { jetzt: 0, bald: 1, spaeter: 2, offen: 3, erledigt: 4, vorbei: 5 };
  alle.sort((x, y) => (rang[x.lage] - rang[y.lage]) || String(x.datum || '9999').localeCompare(String(y.datum || '9999')));
  const horizont = iso(new Date(Date.UTC(heute.getUTCFullYear() + 15, 11, 31)));
  const termine = alle.filter((t) => !t.datum || t.datum <= horizont).filter((t) => t.lage !== 'vorbei' || (t.tage != null && t.tage >= -366));
  const k = a.id ? kopf(zeilen[0]) : null;
  return Object.assign({ ok: true, art: 'termine' }, k || { adresse: 'Bestand', objektnummer: null }, {
    portfolio: !a.id, anzahl_objekte: zeilen.length, stand: de(iso(heute)),
    anzahl: termine.length, bald: termine.filter((t) => t.lage === 'bald' || t.lage === 'jetzt').length,
    termine: termine.slice(0, 120), fehlt: fehlt.slice(0, 40),
    erinnerung: { mieterhoehung: !!(erin && erin.mieterhoehung), text: erin && erin.mieterhoehung ? 'Die Erinnerung vor einer Mieterhöhung ist an. DealPilot schickt rund zwei Monate vorher eine Mail.'
      : 'Die Erinnerung vor einer Mieterhöhung ist aus. Einschalten in DealPilot unter Einstellungen, Erinnerung vor Mieterhöhung.' },
    knoepfe: (a.id ? [{ titel: 'Verkauf und Exit', nachricht: 'Was bleibt beim Verkauf von Objekt ' + (k.objektnummer || a.id) + '? (objekt_verkauf, id ' + a.id + ')' },
      { titel: 'Mietleiter', nachricht: 'Zeig mir die Mietleiter von Objekt ' + (k.objektnummer || a.id) + ' (mieterhoehung_berechnen, id ' + a.id + ').' }] : [])
      .concat([{ titel: 'Steuer-Checkliste', nachricht: 'Was fehlt für meine Steuer ' + (heute.getUTCFullYear() - 1) + '? (steuer_checkliste)' }]),
    hinweis_text: RECHT_HINWEIS + ' Gesetzliche Fristen ohne Feiertage. ' + STEUER_HINWEIS,
    hinweis: 'Termine und Fristen aus den in DealPilot gespeicherten Werten und den gesetzlichen Fristen (Paragraf steht dabei). Nach Datum nennen, die nächsten zuerst. '
      + 'Was unter fehlt steht, als „fehlt, in DealPilot eintragen“ nennen. Nichts schätzen.' });
}

/* ══ 3 · VERSICHERUNGEN ═══════════════════════════════════════════════════ */
const RE_VERS = /versicher|police|pr(ä|ae)mie|haftpflicht|elementar/i;
function versicherungAus(z, x) {
  x = x || {};
  const d = z.data || {}, k = kopf(z), heute = x.heute || new Date(), hj = heute.getUTCFullYear();
  const L = (r, f) => link(x.basis, z.id, r, f);
  const ein = json(d._dok_eingang) || {}, aus = json(d._dok_auswertung) || {};
  const buch = (Array.isArray(ein.buchungen) ? ein.buchungen : []).filter((b) => RE_VERS.test(String(b.kategorie || '')) || RE_VERS.test(String(b.position || '')));
  const jeJahr = {};
  buch.forEach((b) => { const j = Number(b.jahr) || null; const key = j || 'ohne'; jeJahr[key] = jeJahr[key] || { jahr: j, anzahl: 0, summe: 0 }; jeJahr[key].anzahl++; jeJahr[key].summe = r2(jeJahr[key].summe + (zahl(b.betrag) || 0)); });
  const belege = Object.keys(jeJahr).map((j) => jeJahr[j]).sort((a, b) => (b.jahr || 0) - (a.jahr || 0));
  const unterlagen = (Array.isArray(aus.dokumente) ? aus.dokumente : []).filter((x2) => RE_VERS.test(String(x2.typ || '')) || RE_VERS.test(String(x2.label || '')))
    .map((x2) => ({ art: x2.label || x2.typ || 'Unterlage', datum: x2.datum || null }));
  const ablage = (x.dateien || []).filter((f) => RE_VERS.test(String(f.ordner || '')) || RE_VERS.test(String(f.name || '')));
  const ablageJe = {}; ablage.forEach((f) => { const key = (f.ordner || 'Ablage') + '|' + (f.jahr || ''); ablageJe[key] = ablageJe[key] || { ordner: f.ordner || 'Ablage', jahr: f.jahr || null, anzahl: 0 }; ablageJe[key].anzahl++; });
  let check = [];
  try { const W = require('../mcpWerkzeuge'); check = [hj - 1, hj].map((j) => { const c = W.checklistePunkte(d, j, { heuteJahr: hj }) || {}; const p = (Array.isArray(c.punkte) ? c.punkte : []).find((y) => y.punkt === 'Versicherung'); return p ? { jahr: j, stand: p.stand, quelle: sauber(p.quelle) } : null; }).filter(Boolean); } catch (e) { check = []; }
  const art = String(d.objart || '').toUpperCase(), etw = /ETW|WOHNUNG/.test(art), sanierung = zahl(d.san) > 0 || zahl(d.sanierung) > 0;
  const vermietet = zahl(d.nkm) > 0;
  const ueblich = [
    { police: 'Wohngebäudeversicherung (Feuer, Leitungswasser, Sturm, Hagel)', wer: etw ? 'schließt die Eigentümergemeinschaft ab, Kosten stecken im Hausgeld' : 'schließt du als Eigentümer ab', pflicht: zahl(d.d1) > 0 ? 'Banken verlangen sie meist als Nachweis für das Darlehen.' : null },
    { police: 'Elementarschäden (Starkregen, Hochwasser, Rückstau)', wer: etw ? 'Baustein der Gebäudeversicherung der Gemeinschaft, im Beschluss prüfen' : 'Baustein der Wohngebäudeversicherung', pflicht: null },
    { police: etw ? 'Haftpflicht für die vermietete Wohnung' : 'Haus- und Grundbesitzerhaftpflicht', wer: etw ? 'Gemeinschaftseigentum versichert die Gemeinschaft, für dein Sondereigentum prüfst du deine Haftpflicht' : 'du als Eigentümer, Verkehrssicherungspflicht (Wege, Winterdienst)', pflicht: null },
    { police: 'Mietausfall nach versichertem Schaden', wer: 'oft in der Wohngebäudeversicherung enthalten, Dauer prüfen', pflicht: null }
  ];
  if (sanierung) ueblich.push({ police: 'Bauherrenhaftpflicht', wer: 'bei größeren Baumaßnahmen am Objekt', pflicht: null });
  const fehlt = [];
  if (!belege.length && !unterlagen.length && !ablage.length) fehlt.push({ was: etw ? 'Nachweis zur Versicherung (Hausgeldabrechnung oder eigene Haftpflicht)' : 'Versicherungsschein oder Beitragsrechnung', wo: 'Unterlagen einlesen: Reiter Steuern, Belege und Unterlagen', link: L('steuer'), werkzeug: 'unterlagen_hochladen', argumente: { id: z.id, jahr: hj } });
  return Object.assign({ ok: true, art: 'versicherung' }, k, {
    erfasst: !!(belege.length || unterlagen.length || ablage.length),
    belege: belege, unterlagen: unterlagen, ablage: Object.keys(ablageJe).map((x2) => ablageJe[x2]), checkliste: check,
    ueblich: ueblich, umlage: vermietet ? 'Beiträge für Sach- und Haftpflichtversicherung des Gebäudes darfst du als Betriebskosten auf die Mieter umlegen, wenn der Mietvertrag das vorsieht (§ 2 Nr. 13 BetrKV).' : null,
    steuer: 'Beiträge für ein vermietetes Objekt sind Werbungskosten in der Anlage V.', fehlt: fehlt,
    nicht_gespeichert: 'DealPilot führt keine eigene Versicherungsliste. Gelesen werden Belege, ausgewertete Unterlagen und die Ablage.',
    knoepfe: [{ titel: 'Beleg einlesen', werkzeug: 'unterlagen_hochladen', argumente: { id: z.id, jahr: hj } },
      { titel: 'Steuer-Checkliste', nachricht: 'Was fehlt für die Steuer ' + (hj - 1) + ' bei Objekt ' + (k.objektnummer || z.id) + '? (steuer_checkliste, id ' + z.id + ')' }],
    link: L('steuer'),
    hinweis_text: VERS_HINWEIS + ' Welche Deckung passt, klärt ein Versicherungsberater.',
    hinweis: 'Versicherungen aus Belegen, Unterlagen und Ablage in DealPilot (Summen je Jahr, keine Namen, keine Dateinamen). Was fehlt, als „fehlt, in DealPilot eintragen“ nennen. '
      + 'Die Liste ueblich ist ein allgemeiner Hinweis, keine Empfehlung. Keine Versicherer nennen.' });
}
async function objekt_versicherungen(ctx, a) {
  const z = await objekt(ctx.userId, (a || {}).id);
  if (!z) return { ok: false, art: 'versicherung', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(z.id);
  let dateien = []; try { dateien = await D.ablage(ctx.userId, z.id); } catch (e) { dateien = []; }
  return versicherungAus(z, { basis: ctx.basis, heute: D.heute(), dateien: dateien });
}

/* ══ 4 · ENERGIE UND GEBÄUDEMODERNISIERUNGSGESETZ ═════════════════════════ */
const HEIZART = { FUSSBODENHEIZUNG: 'Fußbodenheizung', ZENTRALHEIZUNG: 'Zentralheizung', EINZELOEFEN: 'Einzelöfen', SONSTIGE: 'Sonstige' };
/** Nachrüstpflicht nach dem Eigentümerwechsel: dieselbe Regel wie der Haus-Bericht (frontend/js/haus-check-pdf.js h7, wissen 30.11.2026):
 *  Wohnungseigentum ohne Hinweis (betrifft die Gemeinschaft), Baujahr ab 2002 keine, sonst oberste Geschossdecke nach Dach und
 *  Leitungen nach Keller (nhk_dach 2 nicht ausgebaut, 1/3 ausgebaut oder flach, nhk_geschosse 0/1 mit Keller, 2/3 ohne). */
function nachruesten(d) {
  const art = String(d.objart || '').toUpperCase();
  if (/ETW|WOHNUNG/.test(art)) return { etw: true };
  const bj = zahl(d.baujahr);
  if (bj && bj >= 2002) return { keine: true, baujahr: bj };
  const dach = String(d.nhk_dach == null ? '' : d.nhk_dach), g = String(d.nhk_geschosse == null ? '' : d.nhk_geschosse);
  const keller = g === '0' || g === '1' ? 'ja' : (g === '2' || g === '3' ? 'nein' : '');
  const teile = [dach === '2' ? 'die oberste Geschossdecke zum unbeheizten Dachboden' : (dach === '1' || dach === '3' ? 'die oberste Geschossdecke oder das Dach darüber' : 'die oberste Geschossdecke, falls darüber ein unbeheizter Dachboden liegt'),
    keller === 'ja' ? 'ungedämmte Heizungs- und Warmwasserleitungen im Keller, falls er unbeheizt ist' : (keller === 'nein' ? 'ungedämmte Heizungs- und Warmwasserleitungen in unbeheizten Räumen wie Garage oder Dachboden' : 'ungedämmte Heizungs- und Warmwasserleitungen in unbeheizten Räumen, etwa einem unbeheizten Keller')];
  return { keine: false, teile: teile, baujahr: bj || null };
}
function energieAus(z, x) {
  x = x || {};
  const d = z.data || {}, k = kopf(z), heute = x.heute || new Date();
  const L = (r, f) => link(x.basis, z.id, r, f);
  const aus = json(d._dok_auswertung) || {};
  const ausweisDoks = (Array.isArray(aus.dokumente) ? aus.dokumente : []).filter((y) => /energieausweis/i.test(String(y.typ || '') + ' ' + String(y.label || '')))
    .map((y) => ({ art: y.label || 'Energieausweis', datum: y.datum || null }));
  const ausweisAblage = (x.dateien || []).filter((f) => /energieausweis/i.test(String(f.ordner || '') + ' ' + String(f.name || ''))).map((f) => ({ ordner: f.ordner || 'Energieausweis', jahr: f.jahr || null }));
  const klasse = d.ds2_energie || d.energieklasse || null;
  const ea = ausweisAus(d);   /* v6420 */
  const heiz = { art: HEIZART[String(d.eq_heating || '')] || (d.eq_heating ? String(d.eq_heating) : null), modernisiert: d.mod_heizung || null,
    standardstufe: d.ausst_heizung != null && d.ausst_heizung !== '' ? String(d.ausst_heizung).replace('.', ',') : null,
    baujahr_waermeerzeuger: ea.baujahr_waermeerzeuger, energietraeger: ea.energietraeger };
  const nr = nachruesten(d);
  const kaufdat = isoTag(d.kaufdat);
  const we = zahl(d.einheiten);
  const fehlt = [];
  if (!klasse) fehlt.push({ was: 'Energieeffizienzklasse', wo: 'Reiter Objekt, Energieklasse (oder Energieausweis einlesen)', link: L('objekt', 'ds2_energie') });
  if (!ausweisDoks.length && !ausweisAblage.length) fehlt.push({ was: 'Energieausweis', wo: 'Energieausweis einlesen, DealPilot legt ihn im Ordner Energieausweis ab', link: L('objekt'), werkzeug: 'unterlagen_hochladen', argumente: { id: z.id } });
  if (!heiz.art && !heiz.modernisiert) fehlt.push({ was: 'Heizung (Art und letzte Modernisierung)', wo: 'Reiter Objekt, Ausstattung, Heizung', link: L('objekt', 'eq_heating') });
  if (!zahl(d.baujahr)) fehlt.push({ was: 'Baujahr', wo: 'Reiter Objekt, Baujahr', link: L('objekt', 'baujahr') });
  const pflichten = [];
  pflichten.push({ thema: 'Energieausweis', paragraf: '§ 80 Abs. 3 bis 5, § 79 Abs. 3 GModG',
    text: 'Bei Verkauf oder Vermietung legst du den Energieausweis spätestens bei der Besichtigung vor und übergibst ihn nach Vertragsschluss. Er gilt zehn Jahre.',
    stand: (ausweisDoks.length || ausweisAblage.length ? 'in DealPilot vorhanden' : 'in DealPilot nicht vorhanden')
      + (ea.gueltig_bis ? (ea.gueltig_bis < iso(heute) ? ', abgelaufen am ' : ', gültig bis ') + de(ea.gueltig_bis) : '') });
  pflichten.push({ thema: 'Immobilienanzeige', paragraf: '§ 87 GModG', text: 'In einer Anzeige stehen Art des Ausweises, Energiekennwert, wesentlicher Energieträger, Baujahr und bei Wohngebäuden die Effizienzklasse.', stand: klasse ? 'Klasse ' + klasse + ' hinterlegt' : 'Klasse fehlt' });
  if (nr.etw) pflichten.push({ thema: 'Nachrüstpflichten', paragraf: '§ 35, § 69 GModG', text: 'Dämmung der obersten Geschossdecke und der Leitungen betrifft das Gemeinschaftseigentum. Darum kümmert sich die Eigentümergemeinschaft, Beschlüsse stehen im Protokoll.', stand: 'Gemeinschaft' });
  else if (nr.keine) pflichten.push({ thema: 'Nachrüstpflichten', paragraf: '§ 35, § 69 GModG', text: 'Keine Nachrüstpflicht: Baujahr ' + nr.baujahr + ', gebaut nach der Energieeinsparverordnung. Dämmung der obersten Geschossdecke und der Leitungen war beim Bau schon vorgeschrieben.', stand: 'keine' });
  else {
    const frist = kaufdat && we != null && we <= 2 ? plusJahre(kaufdat, 2) : null;
    pflichten.push({ thema: 'Nachrüstpflichten', paragraf: '§ 35, § 69 Abs. 2 bis 4 GModG',
      text: 'Falls noch nicht erledigt, dämmst du ' + nr.teile.join(' und ') + '. Das gilt nur, wo der Mindestwärmeschutz fehlt.'
        + (we != null && we <= 2 ? ' Bei Häusern mit bis zu zwei Wohnungen gilt dafür eine Frist von zwei Jahren nach dem Eigentümerwechsel (§ 35 Abs. 3)' + (frist ? ', hier bis ' + de(frist) : '') + '.' : ''),
      stand: nr.baujahr ? 'Baujahr ' + nr.baujahr + ', vor 2002' : 'Baujahr fehlt', frist: frist ? de(frist) : null });
  }
  pflichten.push({ thema: 'Heizung', paragraf: '§§ 71 bis 73 GModG aufgehoben, § 43 GModG',
    text: 'Die frühere Austauschpflicht für alte Heizkessel und die 65-%-Regel sind entfallen. Wer ab dem 29.07.2026 eine neue Öl- oder Gasheizung einbaut, muss einen wachsenden Anteil Biobrennstoff oder Wasserstoff nutzen, 10 % ab 2029 bis 60 % ab 2040.',
    stand: ea.baujahr_waermeerzeuger ? 'Wärmeerzeuger von ' + ea.baujahr_waermeerzeuger + ' laut Energieausweis' + (ea.energietraeger ? ', ' + ea.energietraeger : '')
      : (heiz.modernisiert ? 'Heizung zuletzt modernisiert: ' + heiz.modernisiert : (zahl(d.baujahr) ? 'ohne Angabe, Alter wie das Haus (Baujahr ' + zahl(d.baujahr) + ')' : 'ohne Angabe')) });
  return Object.assign({ ok: true, art: 'energie' }, k, {
    energieklasse: klasse, heizung: heiz, energieausweis: { unterlagen: ausweisDoks, ablage: ausweisAblage, vorhanden: !!(ausweisDoks.length || ausweisAblage.length),
      gueltig_bis: ea.gueltig_bis ? de(ea.gueltig_bis) : null, abgelaufen: ea.gueltig_bis ? ea.gueltig_bis < iso(heute) : null, quelle: ea.quelle },
    wohneinheiten: we, pflichten: pflichten, fehlt: fehlt,
    gesetz: 'Gebäudemodernisierungsgesetz (GModG), vormals Gebäudeenergiegesetz, in Kraft seit 29.07.2026.',
    knoepfe: [{ titel: 'Energieausweis einlesen', werkzeug: 'unterlagen_hochladen', argumente: { id: z.id } },
      { titel: 'Sanierung und Förderung', nachricht: 'Welche Sanierung lohnt sich bei Objekt ' + (k.objektnummer || z.id) + ' und welche Förderung gibt es? (id ' + z.id + ')' }],
    link: L('objekt', 'ds2_energie'),
    hinweis_text: RECHT_HINWEIS + ' Stand der Regeln beim Erstellen, vor einer Maßnahme den aktuellen Stand prüfen.',
    hinweis: 'Energie aus den in DealPilot gespeicherten Feldern, Pflichten als allgemeiner Hinweis mit Paragraf des Gebäudemodernisierungsgesetzes. '
      + 'Nie „GEG § 72“ als geltende Pflicht nennen, die Austauschpflicht ist aufgehoben. Was fehlt, als „fehlt, in DealPilot eintragen“ nennen.' });
}
async function objekt_energie(ctx, a) {
  const z = await objekt(ctx.userId, (a || {}).id);
  if (!z) return { ok: false, art: 'energie', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(z.id);
  let dateien = []; try { dateien = await D.ablage(ctx.userId, z.id); } catch (e) { dateien = []; }
  return energieAus(z, { basis: ctx.basis, heute: D.heute(), dateien: dateien });
}

/* ══ Text für Clients ohne Ansicht ════════════════════════════════════════ */
const zelle = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' ');
function tab(kopfZ, zeilen) { return '| ' + kopfZ.map(zelle).join(' | ') + ' |\n|' + kopfZ.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n'); }
function titel(e, t) { return '## ' + t + ': ' + (e.adresse || '') + (e.objektnummer ? ' (Nr. ' + e.objektnummer + ')' : ''); }
function fehltMd(e) { return e.fehlt && e.fehlt.length ? '**Fehlt, in DealPilot eintragen:**\n' + e.fehlt.map((f) => '- ' + (f.objekt && e.portfolio ? f.objekt + ': ' : '') + f.was + ' (' + f.wo + ')' + (f.link ? ' [öffnen](' + f.link + ')' : '')).join('\n') : ''; }
function verkaufMd(e) {
  const t = [titel(e, 'Verkauf und Exit')];
  t.push(tab(['Posten', 'Betrag', 'Grundlage'], [
    ['Verkaufspreis', e.wert ? eur(e.wert.betrag) : FEHLT, e.wert ? e.wert.herkunft + (e.wert.stand ? ', Stichtag ' + e.wert.stand : '') : ''],
    ['Restschuld', e.restschuld ? '- ' + eur(e.restschuld.betrag) : (e.erloes_vor_steuer != null ? 'kein Darlehen' : FEHLT), e.restschuld ? 'Stand ' + (e.restschuld.stand || 'heute') : ''],
    ['Erlös vor Steuer', e.erloes_vor_steuer != null ? eur(e.erloes_vor_steuer) : FEHLT, ''],
    ['Steuer auf den Gewinn', e.steuer ? (e.steuer.betrag ? '- ' + eur(e.steuer.betrag) : '0 €') : (e.halter === 'gesellschaft' ? 'im Reiter Steuer' : FEHLT), e.steuer ? e.steuer.methode : ''],
    ['Erlös nach Steuer', e.erloes_nach_steuer != null ? eur(e.erloes_nach_steuer) : FEHLT, 'ohne Verkaufskosten']]));
  t.push('**Zehnjahresfrist (§ 23 EStG):** ' + e.spekulationsfrist.text);
  if (e.gewinn_23) t.push('Gewinn nach § 23 EStG: ' + eur(e.gewinn_23.gewinn) + ' (Preis minus fortgeführte Anschaffungskosten ' + eur(e.gewinn_23.fortgefuehrte_ak) + ', AfA bisher ' + (e.afa_bisher ? eur(e.afa_bisher.betrag) + ' aus ' + e.afa_bisher.herkunft : '') + ').');
  if (e.finanzierung_hinweise && e.finanzierung_hinweise.length) t.push('**Darlehen:**\n' + e.finanzierung_hinweise.map((x) => '- ' + x).join('\n'));
  t.push('Nicht enthalten: ' + e.nicht_enthalten.join(', ') + '.');
  const f = fehltMd(e); if (f) t.push(f);
  t.push(e.hinweis_text);
  if (e.link) t.push('[In DealPilot öffnen](' + e.link + ')');
  return t.join('\n\n');
}
function termineMd(e) {
  const t = [e.portfolio ? '## Termine und Fristen im Bestand (' + e.anzahl_objekte + ' Objekte)' : titel(e, 'Termine und Fristen')];
  t.push(tab(e.portfolio ? ['Wann', 'Objekt', 'Bereich', 'Was'] : ['Wann', 'Bereich', 'Was'], e.termine.map((x) => {
    const w = (x.datum_text || 'offen') + (x.lage === 'erledigt' ? ' (erledigt)' : (x.lage === 'jetzt' ? ' (jetzt)' : (x.lage === 'bald' ? ' (bald)' : '')));
    return e.portfolio ? [w, x.objekt, x.art, x.was] : [w, x.art, x.was]; })));
  t.push(e.erinnerung.text);
  const f = fehltMd(e); if (f) t.push(f);
  t.push(e.hinweis_text);
  return t.join('\n\n');
}
function versicherungMd(e) {
  const t = [titel(e, 'Versicherungen')];
  t.push(e.erfasst ? '**In DealPilot erfasst:**' : '**In DealPilot ist zu Versicherungen nichts erfasst.**');
  if (e.belege.length) t.push(tab(['Jahr', 'Belege', 'Summe brutto'], e.belege.map((b) => [b.jahr || 'ohne Jahr', b.anzahl, eur(b.summe)])));
  if (e.unterlagen.length) t.push('Unterlagen: ' + e.unterlagen.map((u) => u.art + (u.datum ? ' (' + u.datum + ')' : '')).join(', '));
  if (e.ablage.length) t.push('Ablage: ' + e.ablage.map((a) => a.anzahl + ' Datei(en) im Ordner ' + a.ordner + (a.jahr ? ' ' + a.jahr : '')).join(', '));
  if (e.checkliste.length) t.push('Steuer-Checkliste: ' + e.checkliste.map((c) => c.jahr + ' ' + c.stand + ' (' + c.quelle + ')').join(', '));
  t.push('**Üblich bei dieser Objektart:**\n' + e.ueblich.map((u) => '- ' + u.police + ': ' + u.wer + (u.pflicht ? '. ' + u.pflicht : '')).join('\n'));
  if (e.umlage) t.push(e.umlage);
  t.push(e.steuer);
  const f = fehltMd(e); if (f) t.push(f);
  t.push(e.hinweis_text);
  return t.join('\n\n');
}
function energieMd(e) {
  const t = [titel(e, 'Energie und Gebäudemodernisierungsgesetz')];
  t.push(tab(['Angabe', 'Wert'], [['Energieklasse', e.energieklasse || FEHLT], ['Heizung', e.heizung.art || FEHLT], ['Heizung zuletzt modernisiert', e.heizung.modernisiert || FEHLT],
    ['Wärmeerzeuger', e.heizung.baujahr_waermeerzeuger ? 'Baujahr ' + e.heizung.baujahr_waermeerzeuger + (e.heizung.energietraeger ? ', ' + e.heizung.energietraeger : '') : FEHLT],
    ['Energieausweis', e.energieausweis.vorhanden ? 'in DealPilot vorhanden' + (e.energieausweis.gueltig_bis ? (e.energieausweis.abgelaufen ? ', abgelaufen am ' : ', gültig bis ') + e.energieausweis.gueltig_bis : '') : FEHLT], ['Baujahr', e.baujahr || FEHLT]]));
  t.push(tab(['Thema', 'Paragraf', 'Was gilt', 'Hier'], e.pflichten.map((p) => [p.thema, p.paragraf, p.text, p.stand || ''])));
  t.push(e.gesetz);
  const f = fehltMd(e); if (f) t.push(f);
  t.push(e.hinweis_text);
  return t.join('\n\n');
}
function art(e) { return e && typeof e === 'object' && ARTEN[e.art] ? e.art : null; }
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Keine Auswertung.';
  if (e.art === 'verkauf') return verkaufMd(e);
  if (e.art === 'termine') return termineMd(e);
  if (e.art === 'versicherung') return versicherungMd(e);
  if (e.art === 'energie') return energieMd(e);
  return e.hinweis || '';
}

/* ══ Werkzeuge ════════════════════════════════════════════════════════════ */
const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const WERKZEUGE = [
  { name: 'objekt_verkauf', stufe: 'lesen', fn: objekt_verkauf, titel: 'Verkauf und Exit',
    beschreibung: 'Was bleibt beim Verkauf eines Objekts? Verkaufspreis (Gutachten, Bankbewertung, maßgebender Wert der App oder eigene Angabe), Restschuld heute, '
      + 'Zehnjahresfrist nach § 23 EStG mit Tag der Steuerfreiheit, Gewinn und Steuer aus dem Rechenkern der App, Erlös vor und nach Steuer, Vorfälligkeit nur als Hinweis. Mit Ansicht. '
      + 'Wann nehmen: bei „was bleibt, wenn ich verkaufe?“, Exit, Spekulationsfrist, Verkaufserlös, „kann ich steuerfrei verkaufen?“, Ablösung des Darlehens beim Verkauf. '
      + 'Wann nicht: für den Wert allein (marktbericht_anzeigen) oder die Rendite bis zum Exit (objekt_kennzahlen). Keine Steuerberatung.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID,
      verkaufspreis: { type: 'number', description: 'nur wenn der Nutzer einen Preis nennt, in Euro. Ohne Angabe gilt der in DealPilot gespeicherte Wert' },
      verkaufsdatum: { type: 'string', description: 'geplanter Verkaufstag JJJJ-MM-TT, ohne Angabe heute' } },
      required: ['id'], additionalProperties: false } },
  { name: 'objekt_termine', stufe: 'lesen', fn: objekt_termine, titel: 'Termine und Fristen',
    beschreibung: 'Termine und Fristen eines Objekts oder des ganzen Bestands: Ende der Zinsbindung je Darlehen, Mieterhöhung verlangbar ab, Ende der Zehnjahresfrist (§ 23 EStG), '
      + '15-%-Frist für anschaffungsnahe Kosten, WEG-Maßnahmen, Befristung, Nebenkostenabrechnung (§ 556 Abs. 3 BGB), Steuererklärung (§ 149 AO), Grundsteuer (§ 28 GrStG), Ablauf des Energieausweises, Erinnerung der App. Mit Ansicht. '
      + 'Wann nehmen: bei „welche Termine habe ich?“, „wann endet die Zinsbindung?“, „wann kann ich die Miete erhöhen?“, „wann läuft der Energieausweis ab?“, „was steht dieses Jahr an?“, Fristen. '
      + 'Wann nicht: für offene Punkte aus Unterlagen (portfolio_todos) oder den Tagesplan des Makler-Hubs (tagesplan).',
    parameter: { type: 'object', properties: { id: { type: 'string', description: 'Objekt-UUID aus objekte_liste, ohne Angabe alle Objekte im Bestand' } }, additionalProperties: false } },
  { name: 'objekt_versicherungen', stufe: 'lesen', fn: objekt_versicherungen, titel: 'Versicherungen',
    beschreibung: 'Was zu Versicherungen eines Objekts in DealPilot steht (Belege je Jahr mit Summe, Unterlagen, Ablage, Stand der Steuer-Checkliste) und welche Policen bei dieser Objektart üblich sind, als Hinweis. Mit Ansicht. '
      + 'Wann nehmen: bei „wie ist das Objekt versichert?“, „fehlt eine Versicherung?“, Gebäudeversicherung, Haftpflicht, Elementarschäden, Umlage der Versicherung. '
      + 'Wann nicht: für einzelne Belege mit Posten (belege_liste). Keine Versicherungsberatung, keine Versicherer nennen.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false } },
  { name: 'objekt_energie', stufe: 'lesen', fn: objekt_energie, titel: 'Energie und Pflichten',
    beschreibung: 'Energieklasse, Heizung, Energieausweis in DealPilot und die Pflichten nach dem Gebäudemodernisierungsgesetz (vormals GEG) als Hinweis mit Paragraf: Energieausweis, Immobilienanzeige, '
      + 'Nachrüstpflichten (oberste Geschossdecke, Leitungen), Heizung. Mit Ansicht. '
      + 'Wann nehmen: bei Energieausweis, Energieklasse, „muss ich die Heizung tauschen?“, GEG- bzw. GModG-Pflichten, Dämmpflicht, Heizungsalter. '
      + 'Wann nicht: für Sanierungskosten und Förderung (objekt_kennzahlen bzw. Co-Pilot). Keine Rechtsberatung.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false } }
];
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, WERKZEUGE, registrieren, uiHtml, art, markdown,
  objekt_verkauf, objekt_termine, objekt_versicherungen, objekt_energie, verkaufRechnen, termineAus, versicherungAus, energieAus,
  wertAnsatz, afaSerie, abgabefrist, grundsteuerNaechste, nachruesten, sauber, isoTag, ausweisAus, _setzeDeps, FEHLT, STEUER_HINWEIS };
