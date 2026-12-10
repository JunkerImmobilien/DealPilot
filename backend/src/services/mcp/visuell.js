'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/visuell.js — v5970 · DealPilot für Claude: Objektsteckbrief, Vergleich, Score im Detail,
 * Quick-Check mit Gesamtauswertung, jeweils dreifach ausgegeben:
 *   (a) Text mit Markdown-Tabellen (jeder Client, auch ohne Darstellung)
 *   (b) structuredContent passend zum outputSchema des Werkzeugs (MCP 2025-06-18 ff.)
 *   (c) MCP-App-Ansicht ui://dealpilot/auswertung-v5970.html (Erweiterung io.modelcontextprotocol/ui, Stand 2026-01-26):
 *       Claude (Web, Desktop) und ChatGPT zeigen sie als eingebettete Ansicht, andere Clients nehmen (a) und (b).
 *
 * KEINE EIGENE RECHNUNG UND KEINE EIGENE SCORE-LOGIK. Gelesen wird, was die App am Objekt gespeichert hat
 * (_dealpilot_score, _ds2_score mit _ds2_categories, _kpis_*, _potenzial, Pilot-Analyse), gerechnet wird nur über
 * denselben Weg wie schnellcheck und POST /objects/:id/berechnen (flowBerechnung.ergebnisBauen auf den
 * gespiegelten Kernen DealKpis, DealScore, QcHeuristik, ScoreTier). Der Quick-Check ruft schnellcheck selbst.
 *
 * Personenbezogenes: das Ergebnis läuft in services/mcpRpc.js wie jedes Werkzeug durch mcpSchwaerzen.struktur,
 * Text und structuredContent entstehen erst DANACH aus dem pseudonymisierten Ergebnis (antwort()). Das Titelbild
 * (ctx.uiMeta.foto, das verkleinerte Vorschaubild data._thumb der Objektliste) geht nur in _meta des Ergebnisses:
 * die Ansicht bekommt es, das Modell nach der Erweiterung nicht.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');
const { query } = require('../../db/pool');

/* v6030 · neuer Inhalt = neuer Name (Regel 5): Investor-Score in zwei Teilen, Steuerverlauf, Cockpit, Jahresabschluss, Hochladen
   v6050 · Steckbrief im Stil des Investment-Case-PDFs mit Gesamtbewertung und Marktberichten, Ansicht marktbericht_anzeigen */
const UI_URI = 'ui://dealpilot/auswertung-v6400.html';   /* v6190 · Kopf des Steckbriefs nach Breite der Ansicht */
const HOCH_URI = 'ui://dealpilot/hochladen-v7300.html';   /* v7300 · ein Hochladen ohne Rückfrage, weiter von selbst */   /* dieselbe Datei, eigene Adresse für unterlagen_hochladen */
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'auswertung.html');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const THUMB_MAX = 200 * 1024;

let _bot = null, _mcp = null;
const bot = () => _bot || (_bot = require('../agentWerkzeuge'));
const mcpW = () => _mcp || (_mcp = require('../mcpWerkzeuge'));
const dialog = () => require('../telegramDialogService');
const kerne = () => require('../rechenkerne');
const einordnung = () => require('../objektEinordnung');   /* v6100 · E1, E2, E3, E5 */
/* v6030 · Plan des Kontos (Merkmal deal_score_v2 wie calc.js canShowDs2, v5730/v5750), im Prüfer ersetzbar */
let _planLeser = (uid) => require('../subscriptionService').getEffectivePlan(uid);
function _setzePlanLeser(fn) { _planLeser = fn || ((uid) => require('../subscriptionService').getEffectivePlan(uid)); }
async function _investorPlan(userId) {
  try { const p = await _planLeser(userId); const f = p && p.plan_features; return !!(f && f.deal_score_v2); } catch (e) { return false; }
}
let _profilLeser = (uid) => require('../flowProfil').lesen(uid);
function _setzeProfilLeser(fn) { _profilLeser = fn || ((uid) => require('../flowProfil').lesen(uid)); }

/* ── Zahlen ───────────────────────────────────────────────────────────── */
function zahl(v) {   /* Beträge der App: Punkt = Tausender, Komma = Dezimal */
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function dez(v) {   /* Sätze: der Punkt ist nie ein Tausender */
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
function eur(x, stellen) {
  if (x == null || !Number.isFinite(Number(x))) return 'nicht hinterlegt';
  return Number(x).toLocaleString('de-DE', { minimumFractionDigits: stellen || 0, maximumFractionDigits: stellen || 0 }) + ' €';
}
function pct(x, st) { return x == null || !Number.isFinite(Number(x)) ? 'nicht hinterlegt' : Number(x).toFixed(st == null ? 2 : st).replace('.', ',') + ' %'; }
function z2(x) { return x == null || !Number.isFinite(Number(x)) ? 'nicht hinterlegt' : Number(x).toFixed(2).replace('.', ','); }
const zelle = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' ');

function stufeZu(score) {
  if (score == null) return null;
  try { const s = kerne().stufe(score); return { wort: s.wort, versal: s.versal, farbe: s.farbe }; } catch (e) { return null; }
}

/* ── Gemeinsame Bausteine ─────────────────────────────────────────────── */
async function _zeile(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await query('SELECT id, name, seq_no, created_at, updated_at, data, ai_analysis FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  const z = r.rows[0];
  if (typeof z.data === 'string') { try { z.data = JSON.parse(z.data); } catch (e) { z.data = {}; } }
  z.data = z.data || {};
  return z;
}
function _adresse(d) {
  return [d.str, d.hnr].filter(Boolean).join(' ') + (d.plz || d.ort ? ', ' + [d.plz, d.ort].filter(Boolean).join(' ') : '');
}
function deepLink(basis, id, reiter) {
  return String(basis || '').replace(/\/+$/, '') + '/?zu=1&obj=' + encodeURIComponent(id) + '&reiter=' + (reiter || 'objekt');
}

/** Dieselbe Rechnung wie mcpWerkzeuge._rechnen (schnellcheck, was_waere_wenn), hier mit dem Kern-Objekt R dazu. */
async function _kern(userId, d, markt) {
  const flow = require('../flowBerechnung');
  const vorgaben = require('../botVorgabenService');
  const profil = await flow.profilLesen(userId);
  const erg = flow.ergMitProfil(await vorgaben.ergaenzung(userId, d), profil, d);
  const b = flow.ergebnisBauen(d, erg, profil, { markt: markt || null });
  if (!b.ok) return { ok: false, fehlt: b.fehlt };
  return Object.assign({ ok: true, R: b.R }, b.ergebnis);
}
async function _markt(userId, id, d) {
  try {
    const kp = zahl(d.kp);
    if (!kp) return null;
    const mpi = await bot()._marktpreisIndikation(userId, id, d, kp);
    return mpi && mpi.vergleich && mpi.vergleich._basis ? { basis: mpi.vergleich._basis, grund: mpi.vergleich._abschlag_grund || null } : null;
  } catch (e) { return null; }
}

/** Investor-Deal-Score: GESPEICHERTE Kategorien (DealScore2.compute beim Speichern in der App), nichts nachgerechnet. */
const DS2_NAMEN = { rendite: 'Rendite', finanzierung: 'Finanzierung', risiko: 'Risiko', lage: 'Lage & Markt', upside: 'Upside-Potenzial' };   /* wie dealscore2-ui.js catNames */
function ds2Kategorien(d) {
  let c = d._ds2_categories;
  if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = null; } }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const aus = [];
  ['rendite', 'finanzierung', 'risiko', 'lage', 'upside'].concat(Object.keys(c).filter((k) => !DS2_NAMEN[k])).forEach((k) => {
    const x = c[k];
    if (!x || typeof x !== 'object') return;
    aus.push({ key: k, name: DS2_NAMEN[k] || k, punkte: r2(x.score), stufe: stufeZu(x.score),
      kennzahlen_genutzt: x.availableKpis != null ? x.availableKpis : null, kennzahlen_gesamt: x.totalKpis != null ? x.totalKpis : null,
      kennzahlen: (Array.isArray(x.breakdown) ? x.breakdown : []).map((b) => ({ key: b.key, name: b.name, wert: b.value == null ? null : (typeof b.value === 'number' ? r2(b.value) : String(b.value).replace(/_/g, ' ')),
        einheit: b.unit || '', punkte: r2(b.points), gewicht: b.weight != null ? Number(b.weight) : null, angewandt: b.applied !== false })) });
  });
  return aus.length ? aus : null;
}

/** v6030 · Investor Deal Score in zwei Teilen, wie Seitenleiste (calc.js v5730), Portfolio-Cockpit (dashboard.js _zweiJeObjekt)
 *  und Investment-Case-PDF Seite „Auf einen Blick“ (dp-dokumente.js idsGruppen): Gesamtwertung = gespeicherter _ds2_score (der EINE
 *  Investor Deal Score), Investment- und Finanzierungs-Score aus DealScore2._zweiScores() (gespiegelter Kern) auf den GESPEICHERTEN
 *  Kategorien mit der Bewertungsvorlage des Kontos. Kennzahlen je Gruppe mit Wert und Punkten aus categories[].breakdown. */
function zweiTeile(d, keys) {
  if (d._ds2_score == null || d._ds2_score === '') return null;
  let cats = d._ds2_categories;
  if (typeof cats === 'string') { try { cats = JSON.parse(cats); } catch (e) { cats = null; } }
  if (!cats || typeof cats !== 'object' || Array.isArray(cats)) return null;
  if (!Object.keys(cats).some((k) => cats[k] && Array.isArray(cats[k].breakdown))) return null;
  const rk = kerne();
  let z;
  try {
    const cfg = rk.ds2Konfig(keys || {});
    const ro = require('../objektRechnung');
    const a = ro.z(d.d1), b = ro.z(d.d2);
    let w = 0; try { w = Number((rk.weitereDarlehen(d) || {}).betrag) || 0; } catch (e) { w = 0; }
    const darlehen = a == null && b == null && !(w > 0) ? null : (a || 0) + (b || 0) + w;
    let dscr = null; try { dscr = rk.dscrAusGespeichert(d); } catch (e) { dscr = null; }
    z = rk.zweiScores(cats, cfg, { dscr: dscr, darlehen: darlehen, bestand: einordnung().istBestand(d) });   /* v6100 · E1: im Bestand „Halten und optimieren“ */
  } catch (e) { return null; }
  if (!z || !z.investment || !z.finanzierung || z.investment.score == null || z.finanzierung.score == null) return null;
  const bd = {};
  Object.keys(cats).forEach((k) => (cats[k].breakdown || []).forEach((x) => { bd[x.name] = x; }));
  /* v6050 · Marcel 04.12.2026 „weiter alle Werte anzeigen“: JEDE Kennzahl der Gruppe mit Wert, Punkten und Gewicht. Ein gespeicherter
     Wert steht auch dann da, wenn die Kennzahl nicht in den Score eingeht (gewertet false, dann ohne Punkte, wie Tab Bewertung). */
  const kz = (n) => {
    const x = bd[n], hatWert = x && x.value != null && x.value !== '' && typeof x.value !== 'object', gew = x && x.applied !== false && hatWert;
    return { name: n, wert: hatWert ? (typeof x.value === 'number' ? r2(x.value) : String(x.value).replace(/_/g, ' ')) : null, einheit: hatWert ? String(x.unit || '').trim() : '',
      punkte: gew && Number.isFinite(Number(x.points)) ? Math.max(0, Math.min(100, Math.round(x.points))) : null, gewicht: x && x.weight != null ? Number(x.weight) : null,
      gewertet: !!gew };
  };
  /* v6050 · Stärken und Schwächen des Kerns (positives/negatives von _zweiTeil: Kennzahlen ab 75 bzw. bis 50 Punkte), für die Gesamtbewertung */
  const pn = (l) => (l || []).map((x) => ({ name: x.name, wert: x.value == null || typeof x.value === 'object' ? null : (typeof x.value === 'number' ? r2(x.value) : String(x.value).replace(/_/g, ' ')),
    einheit: String(x.unit || '').trim(), punkte: Math.round(Number(x.points)) }));
  const staerken = pn([].concat(z.investment.positives || [], z.finanzierung.positives || []).sort((a, b) => b.points - a.points)).slice(0, 5);
  const schwaechen = pn([].concat(z.investment.negatives || [], z.finanzierung.negatives || []).sort((a, b) => a.points - b.points)).slice(0, 5);
  const teil = (t) => ({ punkte: t.score, stufe: stufeZu(t.score), anteil_pct: t.anteil != null ? t.anteil : null, schwelle: t.schwelle != null ? t.schwelle : null,
    gedeckelt: t.gedeckelt || undefined, deckel: t.deckel || undefined, barkauf: t.barkauf || undefined,
    gruppen: (t.gruppen || []).map((g) => ({ key: g.key, name: g.name, punkte: g.score, stufe: stufeZu(g.score), anteil_pct: g.anteil, kennzahlen: (g.kpis || []).map(kz) })) });
  const ges = Math.round(Number(d._ds2_score));
  return { gesamt: { punkte: ges, stufe: stufeZu(ges), empfehlung: z.gesamt && z.gesamt.empfehlung ? z.gesamt.empfehlung.text : null, empfehlung_art: z.gesamt && z.gesamt.empfehlung ? (z.gesamt.empfehlung.art || null) : null,   /* v6150 · Farbe der Empfehlung wie die App */
   
    deckel: z.gesamt && z.gesamt.deckel ? z.gesamt.deckel.grund : null },
    investment: teil(z.investment), finanzierung: teil(z.finanzierung), staerken: staerken, schwaechen: schwaechen };
}

/** Score-Block wie Tab Bewertung: gespeicherte Scores der App, Zerlegung aus dem Kern, Heuristik der App.
 *  v6030 · opt.investor (Plan mit deal_score_v2) und gerechneter Investor Deal Score: NUR er wird gezeigt (anzeige 'investor'),
 *  in zwei Teilen. Der DealPilot-Score steht dann nicht im Ergebnis (Marcel 04.12.2026). Sonst (Starter) der DealPilot-Score. */
function scoreBlock(d, k, profil, sopt) {
  sopt = sopt || {};
  const s = dialog().scoreLesen(d);
  const qc = (k && k.quickcheck) || {};
  const gerechnet = qc.score != null ? qc.score : null;
  const teil = (qc.teilnoten || []).map((t) => ({ key: t.key, name: t.was, punkte: t.punkte, gewicht: t.gewicht, grundlage: t.grundlage }));
  const opt = (qc.teilnoten || []).filter((t) => t.punkte != null && t.gewicht > 0 && t.punkte < 100)
    .map((t) => ({ name: t.was, luecke_punkte: r2(100 - t.punkte), wirkung_auf_score: r2((100 - t.punkte) * t.gewicht / 100) }))
    .sort((a, b) => b.wirkung_auf_score - a.wirkung_auf_score).slice(0, 3);
  /* v6050 · Marcel 04.12.2026 auf Prod: „Beim Steckbrief steht oben ‚Deal Score nicht gerechnet‘. Den müssen wir nicht mehr anzeigen,
     wenn wir einen Investor-Deal-Score haben.“ Ist der Investor Deal Score gerechnet und ein DealPilot-Score NICHT gespeichert, zeigt
     DealPilot den Investor Deal Score auch ohne Plan-Merkmal (sonst stünde oben „nicht gerechnet“ neben einem vorhandenen Score). */
  const investorZeigen = !!s.investor_gerechnet && (!!sopt.investor || s.dealscore == null);
  const zwei = investorZeigen ? zweiTeile(d, sopt.keys) : null;
  const anzeige = investorZeigen ? 'investor' : 'dealpilot';
  const block = {
    anzeige: anzeige,
    dealscore: { punkte: s.dealscore, stufe: stufeZu(s.dealscore), quelle: s.dealscore != null ? 'in DealPilot gerechnet und am Objekt gespeichert' : null,
      kern_punkte: gerechnet, kern_passt: s.dealscore == null || gerechnet == null ? null : Math.round(gerechnet) === Math.round(s.dealscore),
      teilscores: teil.length ? teil : null, profil: profil || null, deckel: qc.grenze || null },
    investor_deal_score: { punkte: s.investor, stufe: stufeZu(s.investor), gerechnet: s.investor_gerechnet === true,
      vollstaendigkeit_pct: d._kpi_vollstaendig != null ? r2(d._kpi_vollstaendig) : null,
      kategorien: s.investor_gerechnet ? ds2Kategorien(d) : null,
      hinweis: s.investor_gerechnet ? null : 'Der Investor Deal Score ist für dieses Objekt nicht gerechnet (zu wenige Kennzahlen). Keine Zahl nennen.' },
    empfehlung: qc.empfehlung || null, empfehlung_text: qc.empfehlung_text || null,
    begruendungen: (qc.gruende || []).slice(0, 12),
    /* v6050 · am_ziel heißt in qc-heuristik.js „an der Zielrendite der Lageklasse GEMESSEN“, nicht „Ziel erreicht“ (Claude las es so,
       Am Markt 9: 6,73 % bei Ziel 7,0 % gelb mit am_ziel true). Nach außen deshalb gemessen_an, das Feld am_ziel entfällt. */
    ampel: Array.isArray(qc.kennzahlen_ampel) ? qc.kennzahlen_ampel.map((x) => { const o = Object.assign({}, x); if (o.am_ziel) o.gemessen_an = 'Zielrendite der Lageklasse';
      if (o.am_schwelle) o.gemessen_an = 'eigene Schwellen des Kontos'; delete o.am_ziel; delete o.am_schwelle; return o; }) : (qc.kennzahlen_ampel || null),
    optimierung: opt.length ? opt : null,
    zielpreis: qc.zielpreis != null ? qc.zielpreis : null, zielpreis_grund: qc.zielpreis_grund || null,
    noetige_preissenkung_pct: qc.noetige_preissenkung_pct != null ? qc.noetige_preissenkung_pct : null,
    /* v6100 · E1: im Bestand „Halten und optimieren“ mit den Hebeln (flowBerechnung, qc-heuristik.js mit bestand) */
    bestand: qc.bestand === true || undefined, hebel: qc.bestand === true && Array.isArray(qc.hebel) ? qc.hebel : undefined,
    /* v6100 · E3: jede EK-Rendite-Größe mit ihrer Definition */
    ek_rendite: einordnung().ekRenditeDefinitionen(d, k && k.R ? k.R.K : null)
  };
  if (anzeige === 'investor') {
    block.investor_deal_score.zwei = zwei;
    if (zwei && zwei.gesamt.empfehlung) block.investor_deal_score.empfehlung = zwei.gesamt.empfehlung;
    block.dealscore = { ausgeblendet: true, punkte: null, stufe: null, teilscores: null,
      hinweis: 'Im Paket mit Investor Deal Score zeigt DealPilot nur diesen. Den DealPilot-Score nicht nennen.' };
    block.optimierung = null; block.empfehlung = null; block.empfehlung_text = null;
  }
  if (block.bestand) { block.optimierung = null; block.zielpreis = null; block.noetige_preissenkung_pct = null; }   /* v6100 · E1 */
  return block;
}
async function _scoreOpt(userId) {
  const investor = await _investorPlan(userId);
  let keys = {};
  if (investor) { try { const p = await _profilLeser(userId); keys = (p && p.ds && p.ds.ds2) || {}; } catch (e) { keys = {}; } }
  return { investor: investor, keys: keys };
}

/* ── v6050 · Gesamtbewertung: NUR aus vorhandenen, gespeicherten Auswertungen ─────────────────
 * Marcel 04.12.2026: „wenn der Steckbrief noch professioneller aussehen würde … auch mit einer Gesamtbewertung“.
 * Score und Stufe: der angezeigte Score (Investor Deal Score bzw. DealPilot-Score), Stufe aus score-tiers.js.
 * Empfehlung: die des Investor-Kerns (_zweiScores, wie Seitenleiste und PDF) bzw. die der App-Heuristik zum DealPilot-Score.
 * Stärken und Risiken: die Pilot-Analyse (KI-Einschätzung, gespeichert), sonst die Kennzahlen des Investor Deal Scores ab 75 bzw.
 * bis 50 Punkte. Nächste Schritte: portfolio_todos (gespeicherte Daten). Nichts wird formuliert, was nicht schon dasteht.
 * Fehlt alles, gibt es den Abschnitt nicht (null). */
function gesamtbewertung(sb, pilot, todos) {
  const inv = sb.anzeige === 'investor', zw = inv ? sb.investor_deal_score.zwei : null;
  let score = null;
  if (inv && zw) score = { name: 'Investor Deal Score', punkte: zw.gesamt.punkte, stufe: zw.gesamt.stufe };
  else if (inv && sb.investor_deal_score.punkte != null) score = { name: 'Investor Deal Score', punkte: Math.round(sb.investor_deal_score.punkte), stufe: sb.investor_deal_score.stufe };
  else if (!inv && sb.dealscore.punkte != null) score = { name: 'DealPilot-Score', punkte: Math.round(sb.dealscore.punkte), stufe: sb.dealscore.stufe };
  let empfehlung = null;
  if (inv && zw && zw.gesamt.empfehlung) empfehlung = { text: zw.gesamt.empfehlung, zusatz: zw.gesamt.deckel ? 'Begrenzt: ' + zw.gesamt.deckel : null, quelle: 'Investor Deal Score' };
  const br = pilot && pilot.briefing ? pilot.briefing : {};
  /* ohne Investor-Kern: die gespeicherte Empfehlung der Pilot-Analyse (keine live gerechnete Heuristik in der Gesamtbewertung) */
  if (!empfehlung && typeof br.empfehlung === 'string' && br.empfehlung.trim()) empfehlung = { text: br.empfehlung.trim().slice(0, 200), zusatz: null, quelle: 'Pilot-Analyse' };
  const kurzT = (x) => (typeof x === 'string' ? x : (x && (x.titel || x.text || x.punkt || x.beschreibung)) || null);
  const kzT = (k) => k.name + (k.wert != null ? ' ' + String(k.wert).replace('.', ',') + (k.einheit ? ' ' + k.einheit : '') : '') + ' (' + k.punkte + ' Punkte)';
  let staerken = [], risiken = [], q1 = null, q2 = null;
  if (pilot) {
    staerken = (pilot.staerken || []).map(kurzT).filter(Boolean).slice(0, 5);
    risiken = (pilot.risiken || []).map(kurzT).filter(Boolean).slice(0, 5);
    if (staerken.length) q1 = 'Pilot-Analyse';
    if (risiken.length) q2 = 'Pilot-Analyse';
  }
  if (!staerken.length && zw && zw.staerken && zw.staerken.length) { staerken = zw.staerken.map(kzT); q1 = 'Kennzahlen des Investor Deal Scores ab 75 Punkte'; }
  if (!risiken.length && zw && zw.schwaechen && zw.schwaechen.length) { risiken = zw.schwaechen.map(kzT); q2 = 'Kennzahlen des Investor Deal Scores bis 50 Punkte'; }
  const schritte = Array.isArray(todos) ? todos.slice(0, 5).map((t) => ({ text: (t.art ? t.art + ': ' : '') + t.was, faellig: t.faellig || null, quelle: t.quelle || null })) : [];
  const fazit = typeof br.fazit_kurz === 'string' ? br.fazit_kurz.slice(0, 600) : null;
  const pilotEmpf = typeof br.empfehlung === 'string' ? br.empfehlung.slice(0, 200) : null;
  if (!score && !empfehlung && !staerken.length && !risiken.length && !schritte.length && !fazit) return null;
  return { score: score, empfehlung: empfehlung, pilot_empfehlung: pilotEmpf, fazit: fazit, staerken: staerken, staerken_quelle: q1, risiken: risiken, risiken_quelle: q2,
    naechste_schritte: schritte, naechste_schritte_quelle: schritte.length ? 'Offene Punkte aus den gespeicherten Daten (portfolio_todos)' : null,
    pilot_stand: pilot && pilot.stand ? String(pilot.stand).slice(0, 10) : null };
}

/* ── v6050c · Kennzahlen je Stufe (Ankauf, heute, Mieterhöhung, Zielbild) aus GESPEICHERTEN Daten ───────────────
 * Ankauf: _ankauf.kurz (beim Ankauf eingefroren, mit Datum _ankauf.am). Stufen: _potenzial.zusammenfassung.stufen (Reiter Miete,
 * Mieterhöhung und Zielbild, mit Stand). Heute zusätzlich die gespeicherten _kpis_* und der Investor Deal Score. Kein Wert wird gerechnet.
 * Die Prozentzahl der Zielerreichung rechnet nur die App (jahresstaende.js im Browser), sie steht hier nicht. */
function stufenTabelle(d, imBestand, investor) {
  const z0 = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const pzz = d._potenzial && d._potenzial.zusammenfassung ? d._potenzial.zusammenfassung : null;
  const st = (pzz && pzz.stufen) || {};
  const ak = d._ankauf && d._ankauf.kurz && typeof d._ankauf.kurz === 'object' ? d._ankauf : null, akK = ak ? ak.kurz : {};
  const sp = [];
  if (ak) sp.push({ key: 'ankauf', titel: 'Ankauf', stand: ak.am ? String(ak.am).slice(0, 10) : null });
  sp.push({ key: 'heute', titel: imBestand ? 'Heute' : 'Bestand', stand: (pzz && pzz.stand) || null });
  if (st.mieterhoehung) sp.push({ key: 'mieterhoehung', titel: 'Mieterhöhung' + (st.mieterhoehung.jahr ? ' ' + st.mieterhoehung.jahr : ''), stand: (pzz && pzz.stand) || null });
  if (st.zielbild) sp.push({ key: 'zielbild', titel: 'Zielbild' + (st.zielbild.jahr ? ' ' + st.zielbild.jahr : ''), stand: (pzz && pzz.stand) || null });
  if (sp.length < 2 && !st.bestand) return null;
  const b = st.bestand || {}, m = st.mieterhoehung || {}, zb = st.zielbild || {};
  const ds2 = investor && d._ds2_computed === true ? z0(d._ds2_score) : null;
  const zeilen = [
    ['Kaltmiete im Monat', 'eur', { ankauf: z0(akK.nkm) != null ? zahl(akK.nkm) : null, heute: z0(b.kaltmiete_monat) != null ? b.kaltmiete_monat : zahl(d.nkm), mieterhoehung: z0(m.kaltmiete_monat), zielbild: z0(zb.kaltmiete_monat) }],
    ['Kaltmiete im Jahr', 'eur', { heute: z0(b.kaltmiete_jahr), mieterhoehung: z0(m.kaltmiete_jahr), zielbild: z0(zb.kaltmiete_jahr) }],
    ['Bruttorendite', 'pct', { ankauf: z0(akK._kpis_bmy) != null ? r2(akK._kpis_bmy) : null, heute: z0(b.bmy) != null ? b.bmy : (z0(d._kpis_bmy) != null ? r2(d._kpis_bmy) : null), mieterhoehung: z0(m.bmy), zielbild: z0(zb.bmy) }],
    ['DSCR', 'z2', { ankauf: z0(akK._kpis_dscr) != null ? r2(akK._kpis_dscr) : null, heute: z0(b.dscr) != null ? b.dscr : (z0(d._kpis_dscr) != null ? r2(d._kpis_dscr) : null), mieterhoehung: z0(m.dscr), zielbild: z0(zb.dscr) }],
    ['Cashflow nach Steuer im Jahr', 'eur', { ankauf: z0(akK._kpis_cf_ns), heute: z0(d._kpis_cf_ns) }],
    ['LTV', 'pct', { ankauf: z0(akK._kpis_ltv) != null ? r2(akK._kpis_ltv) : null, heute: z0(d._kpis_ltv) != null ? r2(d._kpis_ltv) : null }],
    ['Ertragswert', 'eur', { heute: z0(b.ertragswert), mieterhoehung: z0(m.ertragswert), zielbild: z0(zb.ertragswert) }],
    ['Marktpreisindikation', 'eur', { heute: z0(b.marktpreisindikation_angebote), mieterhoehung: z0(m.marktpreisindikation_angebote), zielbild: z0(zb.marktpreisindikation_angebote) }],
    ['Maßnahmen', 'eur', { mieterhoehung: z0(m.kosten), zielbild: z0(zb.kosten) }],
    ['Investor Deal Score', 'zahl', { ankauf: investor ? z0(akK._ds2_score) : null, heute: ds2 != null ? Math.round(ds2) : null }]
  ].map((x) => ({ kennzahl: x[0], einheit: x[1], werte: x[2] })).filter((x) => sp.some((s) => x.werte[s.key] != null));
  if (!zeilen.length) return null;
  const nv = pzz && pzz.neuvermietung && Number.isFinite(Number(pzz.neuvermietung.wert)) ? pzz.neuvermietung : null;
  return { spalten: sp, zeilen: zeilen, stand: (pzz && pzz.stand) || null, ankauf_am: ak && ak.am ? String(ak.am).slice(0, 10) : null,
    potenzial: nv ? { neuvermietung_wert: Number(nv.wert), barwert_mehrmiete: Number.isFinite(Number(nv.barwert_eur)) ? Number(nv.barwert_eur) : null,
      annahmen: nv.annahmen ? String(nv.annahmen).replace(/[–—]/g, ',').slice(0, 400) : null } : null,
    kennzeichnung: pzz && pzz.kennzeichnung ? String(pzz.kennzeichnung).slice(0, 500) : null,
    /* v6450 · Marcel 07.12.2026: „DealPilot soll auch sagen, wenn er die Miete mit dem Potenzial als Investor hochrechnet“ */
    hochrechnung: (st.mieterhoehung || st.zielbild) ? require('./strategie').hochrechnungMiete(d) : null,
    zielerreichung_hinweis: 'Die Prozentzahl der Zielerreichung (Ankauf, heute, Ziel) rechnet DealPilot in der Pilot-Analyse, sie ist nicht am Objekt gespeichert.' };
}
/** v6050c · Exit und Potenzial aus der GESPEICHERTEN Pilot-Analyse (exit_strategien, potenzial_text), mit Stand */
function exitAus(ai, stand) {
  let a = ai; if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { a = null; } }
  if (!a || typeof a !== 'object') return null;
  const ex = (Array.isArray(a.exit_strategien) ? a.exit_strategien : []).filter((x) => x && (x.frage || x.antwort)).slice(0, 3)
    .map((x) => ({ frage: String(x.frage || '').slice(0, 160), antwort: String(x.antwort || '').replace(/[–—]/g, ',').slice(0, 600) }));
  const pt = typeof a.potenzial_text === 'string' ? a.potenzial_text.replace(/[–—]/g, ',').slice(0, 700) : null;
  if (!ex.length && !pt) return null;
  return { exit: ex, potenzial_text: pt, quelle: 'Pilot-Analyse' + (stand ? ', Stand ' + stand : '') };
}
/** v6050c · Auswertungen als Knöpfe: Werkzeug mit Ansicht, sonst eine Nachricht in den Chat */
function auswertungenFuer(id, imBestand, mb) {
  const l = [{ titel: 'Haus & Unterlagen', text: 'Unterlagen-Auswertung und Hausverlauf', nachricht: 'Zeig mir die Auswertung der Unterlagen und den Hausverlauf zu Objekt ' + id + ' (objekt_unterlagen).' }];
  if (mb && mb.ok && mb.anzahl) l.push({ titel: 'Wert & Lage', text: 'Marktbericht mit Lage, Markt und Verläufen', werkzeug: 'marktbericht_anzeigen', argumente: { id: id } });
  else l.push({ titel: 'Wert & Lage', text: 'Noch kein Marktbericht, Preis anzeigen', werkzeug: 'marktbericht_preis', argumente: { id: id } });
  l.push({ titel: 'Steuern', text: 'Steuerverlauf über die Jahre', werkzeug: 'steuer_verlauf', argumente: { id: id } });
  if (imBestand) {
    l.push({ titel: 'Jahresabgleich', text: 'Schritt für Schritt durch das Vorjahr', werkzeug: 'jahresabgleich_gefuehrt', argumente: { id: id, jahr: new Date().getFullYear() - 1 } });
    l.push({ titel: 'Objekt-Cockpit', text: 'Plan gegen Ist je Jahr', werkzeug: 'objekt_cockpit', argumente: { id: id } });
  }
  return l;
}

/* ── objekt_steckbrief ────────────────────────────────────────────────── */
async function objekt_steckbrief(ctx, a) {
  const z = await _zeile(ctx.userId, (a || {}).id);
  if (!z) return { ok: false, art: 'steckbrief', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(z.id);
  const d = z.data;
  const kopf = dialog().objektSteckbrief(z);
  const markt = await _markt(ctx.userId, z.id, d);
  let k = null;
  try { k = await _kern(ctx.userId, d, markt); } catch (e) { k = null; }
  const K = k && k.ok ? k.kennzahlen : {};
  const kp = zahl(d.kp), wfl = dez(String(d.wfl || '').replace(/\./g, '').replace(',', '.')), nkm = zahl(d.nkm), ze = zahl(d.ze) || 0;
  const einheiten = zahl(d.einheiten) || (d._mfh && Array.isArray(d._mfh.einheiten) && d._mfh.einheiten.length) || null;
  /* gespeichert (App beim letzten Speichern) vor gerechnet (gleicher Kern, gespeicherte Eingaben) */
  const gesp = (f) => { const v = d[f]; return v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v); };
  const wahl = (g, kern) => (g != null ? { wert: r2(g), quelle: 'App' } : (kern != null ? { wert: r2(kern), quelle: 'Kern' } : { wert: null, quelle: null }));
  const dscrG = gesp('_kpis_dscr');   /* wie objekt_lesen und objekt_kennzahlen (telegramDialogService.scoreLesen) */
  const pz = d._potenzial && d._potenzial.zusammenfassung && d._potenzial.zusammenfassung.stufen ? d._potenzial.zusammenfassung.stufen : null;
  let pilot = null;
  try { pilot = await bot().finde('pilot_analyse_lesen').fn(ctx, { id: z.id }); } catch (e) { pilot = null; }
  const pilotOk = pilot && pilot.analyse_vorhanden && !pilot.fremd_sicher;
  const sb = scoreBlock(d, k && k.ok ? k : null, k && k.ok && k.profil ? k.profil.name : null, ctx._scoreOpt || await _scoreOpt(ctx.userId));
  let doks = [];
  try { doks = await require('../dateiAblage').liste(ctx.userId, z.id); } catch (e) { doks = []; }
  const ordner = {};
  doks.forEach((x) => { ordner[x.ordner || 'Ohne Ordner'] = (ordner[x.ordner || 'Ohne Ordner'] || 0) + 1; });
  let ausw = null;
  try { ausw = typeof d._dok_auswertung === 'string' ? JSON.parse(d._dok_auswertung) : d._dok_auswertung; } catch (e) { ausw = null; }
  const foto = typeof d._thumb === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(d._thumb) && d._thumb.length <= THUMB_MAX ? d._thumb : null;
  if (foto) ctx.uiMeta = { foto: foto };
  /* v6050 · Offene Punkte (portfolio_todos, gespeicherte Daten) für „Nächste Schritte“, Marktberichte des Objekts (gespeichert, kostet nichts) */
  let todos = null;
  if (!ctx._ohneZusatz) { try { const t = await bot().finde('portfolio_todos').fn(ctx, { id: z.id }); todos = t && t.objekte && t.objekte[0] ? t.objekte[0].todos : []; } catch (e) { todos = null; } }
  let mb = null;
  if (!ctx._ohneZusatz) {
    try {
      const f = await require('./marktbericht').fuerObjekt(ctx.userId, z.id, 6);
      mb = f.ok ? { ok: true, anzahl: f.anzahl, berichte: f.berichte, weitere: f.weitere, standard_pdf: f.standard_pdf,
        hinweis: f.anzahl ? 'Gespeicherte Berichte, Zahlen wörtlich. Anzeigen mit marktbericht_anzeigen, PDF mit pdf_erstellen (art marktbericht, report_id).'
          : 'Für dieses Objekt gibt es noch keinen Marktbericht. Preis und Inhalt nennt marktbericht_preis.' }
        : { ok: false, hinweis: 'Die Marktberichte ließen sich gerade nicht lesen.' };
    } catch (e) { mb = { ok: false, hinweis: 'Die Marktberichte ließen sich gerade nicht lesen.' }; }
  }
  /* v6050 · Stand der Pilot-Analyse: der Stempel der Analyse (_fuer.stand, v2015), nicht das Änderungsdatum des Objekts */
  let pilotStand = null;
  try { const ai = typeof z.ai_analysis === 'string' ? JSON.parse(z.ai_analysis) : z.ai_analysis; pilotStand = ai && ai._fuer && ai._fuer.stand ? String(ai._fuer.stand).slice(0, 10) : null; } catch (e) { pilotStand = null; }
  if (!pilotStand && pilotOk && pilot.stand) pilotStand = String(pilot.stand).slice(0, 10);
  if (pilotOk) pilot.stand = pilotStand;
  /* v6050 · ortsübliche Vergleichsmiete: dieselbe Rechnung wie das Werkzeug mietspiegel (Reiter Miete der App), erste Wohnung */
  let vgl = null, zul = null;
  if (!ctx._ohneZusatz) {
    try {
      const ms = await require('./mietspiegel').WERKZEUGE.find((w) => w.name === 'mietspiegel').fn(Object.assign({}, ctx, { merkeObjekt: () => {} }), { id: z.id });
      const w0 = ms && ms.ok && ms.wohnungen && ms.wohnungen[0];
      if (w0 && w0.ortsuebliche_vergleichsmiete) vgl = Object.assign({ stufe_text: w0.stufe_text }, w0.ortsuebliche_vergleichsmiete);
      if (w0 && w0.potenzielle_miete) zul = w0.potenzielle_miete;   /* v6050c · E4: heute zulässige Bestandsmiete (Kappung, Vergleichsmiete) */
    } catch (e) { vgl = null; }
  }
  /* v6050 · Bestand (Koordinator nach Marcels Test 04.12.2026): keine Kaufempfehlung und kein Zielpreis, stattdessen Ist, Soll, Potenzial und offene Punkte
     v6100 · E1 (Marcel „alle so umsetzen“): die Empfehlung heißt im Bestand einheitlich „Halten und optimieren“ mit den Hebeln, aus denselben
     Kernen wie die App (qc-heuristik.js und DealScore2 mit bestand), statt leer zu bleiben. Kein Zielpreis. */
  const imBestand = kopf.status === 'bestand';
  let sollIst = null;
  if (imBestand) {
    sb.zielpreis = null; sb.zielpreis_grund = null; sb.noetige_preissenkung_pct = null; sb.optimierung = null;
    sb.bestand = true;
    if (!ctx._ohneZusatz) { try { const si = await bot().finde('soll_ist_lesen').fn(Object.assign({}, ctx, { merkeObjekt: () => {} }), { id: z.id }); sollIst = si && si.ankauf_stand ? { stichtag: si.stichtag || null, besser: si.besser, schlechter: si.schlechter, zeilen: (si.zeilen || []).slice(0, 8) } : null; } catch (e) { sollIst = null; } }
  }
  const gb = gesamtbewertung(sb, pilotOk ? pilot : null, todos);
  if (gb && imBestand) gb.pilot_empfehlung = null;
  /* v6050a · auch eine gespeicherte Empfehlung der Pilot-Analyse, die eine Kaufentscheidung ist („Kaufen“, „Verhandeln“), entfällt im Bestand */
  /* v6100 · E1: dafür steht „Halten und optimieren“ mit den Hebeln, gleich wie in der App (auch „Prüfen“ einer Analyse aus der Ankaufzeit fällt) */
  if (gb && imBestand && gb.empfehlung && gb.empfehlung.quelle !== 'Investor Deal Score') gb.empfehlung = null;
  if (gb && imBestand && !gb.empfehlung) gb.empfehlung = { text: 'Halten und optimieren', zusatz: null, quelle: 'Bestand' };
  if (gb && imBestand) gb.hebel = sb.hebel || einordnung().bestandHebel(d, k && k.R ? k.R : null);
  if (gb && imBestand) gb.bestand = { ist_miete_monat: nkm, soll_miete_monat: pz && pz.mieterhoehung ? pz.mieterhoehung.kaltmiete_monat : null, soll_ab: pz && pz.mieterhoehung ? pz.mieterhoehung.jahr : null,
    zielbild_monat: pz && pz.zielbild ? pz.zielbild.kaltmiete_monat : null, soll_ist: sollIst,
    hochrechnung: pz && (pz.mieterhoehung || pz.zielbild) ? require('./strategie').hochrechnungMiete(d) : null };   /* v6450 */
  return {
    ok: true, art: 'steckbrief', id: z.id,
    gesamtbewertung: gb,
    marktberichte: mb,
    objekt: { bezeichnung: z.name || _adresse(d), adresse: _adresse(d), objektnummer: kopf.objektnummer, objektart: d.objart || d.objektart || null,
      status: kopf.status, status_text: kopf.status_text, angelegt_am: kopf.angelegt_am, geaendert_am: kopf.geaendert_am,
      baujahr: d.baujahr ? String(d.baujahr) : null, wohnflaeche_m2: wfl || null, einheiten: einheiten, titelbild: !!foto },
    kauf: { kaufpreis: kp, kaufpreis_je_m2: kp && wfl ? r2(kp / wfl) : null, nebenkosten: K.nebenkosten != null ? K.nebenkosten : null,
      gesamtinvestition: K.gesamtinvest != null ? K.gesamtinvest : null },
    /* v6050 · Ist-Miete je m² nur aus der WOHNUNGSmiete (nkm / wfl), wie mietspiegel und Reiter Miete; Zusatzmiete (Stellplatz,
       Garage, Küche) steht getrennt. Vorher (nkm + ze) / wfl: Am Markt 9 zeigte 6,27 statt 5,93 €/m². */
    miete: { ist_monat: nkm, zusatz_monat: ze || null, ist_je_m2: nkm && wfl ? r2(nkm / wfl) : null, ist_je_m2_grundlage: 'Nettokaltmiete der Wohnung je m² Wohnfläche, ohne Zusatzmiete',
      /* v6050 · ds2_marktmiete ist eine ANGEBOTSmiete (Marktmiete des Investor Deal Scores), keine ortsübliche Vergleichsmiete */
      angebotsmiete_je_m2: dez(d.ds2_marktmiete), angebotsmiete_quelle: dez(d.ds2_marktmiete) != null ? 'Angebotsmiete (Markt), Marktmiete am Objekt für den Investor Deal Score' : null,
      vergleichsmiete_je_m2: vgl && vgl.eur_qm != null ? vgl.eur_qm : null, vergleichsmiete_spanne: vgl && vgl.unten_eur_qm != null ? [vgl.unten_eur_qm, vgl.oben_eur_qm] : null,
      vergleichsmiete_quelle: vgl && vgl.eur_qm != null ? 'Ortsübliche Vergleichsmiete (§ 558 BGB), ' + (vgl.stufe_text || 'Werkzeug mietspiegel') : null,
      soll_monat: pz && pz.mieterhoehung ? pz.mieterhoehung.kaltmiete_monat : null, soll_ab: pz && pz.mieterhoehung ? pz.mieterhoehung.jahr : null,
      zielbild_monat: pz && pz.zielbild ? pz.zielbild.kaltmiete_monat : null,
      potenzial_stand: d._potenzial && d._potenzial.zusammenfassung ? d._potenzial.zusammenfassung.stand || null : null,
      hochrechnung: pz && (pz.mieterhoehung || pz.zielbild) ? require('./strategie').hochrechnungMiete(d) : null },   /* v6450 · Soll und Zielbild sind Hochrechnung als Investor */
    kennzahlen: {
      bruttorendite_pct: wahl(gesp('_kpis_bmy'), K.bruttorendite), nettorendite_pct: wahl(gesp('_kpis_nmy'), K.nettorendite),
      cashflow_vor_steuer_jahr: wahl(gesp('_kpis_cf_vs'), K.cashflow_vor_steuer_monat != null ? K.cashflow_vor_steuer_monat * 12 : null),
      cashflow_nach_steuer_jahr: wahl(gesp('_kpis_cf_ns'), null),
      dscr: wahl(dscrG, K.dscr), ltv_pct: wahl(gesp('_kpis_ltv'), K.ltv),
      faktor: wahl(null, K.faktor)
    },
    finanzierung: { darlehen: K.darlehen != null ? K.darlehen : null, eigenkapital: K.eigenkapital != null ? K.eigenkapital : null,
      kapitaldienst_jahr: K.kapitaldienst_jahr != null ? K.kapitaldienst_jahr : null,
      zins_pct: dez(d.d1z), tilgung_pct: dez(d.d1t), restschuld_bindungsende: gesp('_kpis_rs_bindung'), bindung_ende: d._kpis_bindung_ende || null,
      zinsbindung_jahre: dez(d.d1_bindj), dscr: dscrG != null ? r2(dscrG) : (K.dscr != null ? K.dscr : null), ltv_pct: gesp('_kpis_ltv') != null ? r2(gesp('_kpis_ltv')) : (K.ltv != null ? K.ltv : null) },
    /* v6050c · Marcel: Finanzierung und Objekt-Cockpit-Teile im Steckbrief. Dieselben Hebel wie objekt_cockpit (jahr.js planGegenIst, hausgeld) */
    jahre: (() => { try { return require('./jahr').planGegenIst(d).filter((x) => x.miete_plan != null || x.miete_ist != null || x.restschuld_plan != null || x.restschuld_ist != null); } catch (e) { return []; } })(),
    hausgeld: imBestand ? (() => { try { return require('./jahr').hausgeld(d); } catch (e) { return null; } })() : null,
    stufen: stufenTabelle(d, imBestand, sb.anzeige === 'investor'),
    exit: pilotOk ? exitAus(z.ai_analysis, pilotStand) : null,
    zulaessige_miete: zul && zul.bestand_zulaessig_eur_qm != null ? { eur_qm: zul.bestand_zulaessig_eur_qm, max_eur_qm: zul.bestand_max_eur_qm != null ? zul.bestand_max_eur_qm : null,
      eur_monat: wfl && zul.bestand_zulaessig_eur_qm ? r2(zul.bestand_zulaessig_eur_qm * wfl) : null, rechtsstand: zul.rechtsstand || null, stand: new Date().toISOString().slice(0, 10),
      quelle: 'Werkzeug mietspiegel (Reiter Miete): Kappung und ortsübliche Vergleichsmiete, heute' } : null,
    auswertungen: auswertungenFuer(z.id, imBestand, mb),
    /* v6100 · E2: eigene Eingabe gegen den Marktbericht am Objekt (das „≠“ der App), E5: Halter und Steuerart */
    lage_abgleich: einordnung().lageAbgleich(d, z.id),
    steuer: einordnung().steuerEinordnung(d, await einordnung().mandantenLesen(ctx.userId)),
    verlauf: pz ? ['bestand', 'mieterhoehung', 'zielbild'].filter((s) => pz[s]).map((s) => ({ stufe: s === 'bestand' ? 'Bestand' : s === 'mieterhoehung' ? 'Mieterhöhung' : 'Zielbild',
      kaltmiete_jahr: pz[s].kaltmiete_jahr != null ? pz[s].kaltmiete_jahr : null, bruttorendite_pct: pz[s].bmy != null ? pz[s].bmy : null, dscr: pz[s].dscr != null ? pz[s].dscr : null })) : null,
    scores: sb,
    chancen: pilotOk ? (pilot.staerken || []).slice(0, 6) : [],
    risiken: pilotOk ? (pilot.risiken || []).slice(0, 6) : [],
    chancen_risiken_quelle: pilotOk ? 'Pilot-Analyse (KI-Einschätzung' + (pilotStand ? ', Stand ' + pilotStand + '. Zahlen im Text gelten zu diesem Stand, die Kennzahlen oben sind die heutigen' : '') + ')' : 'keine Pilot-Analyse am Objekt',
    pilot_stand: pilotOk ? pilotStand : null,
    dokumente: { anzahl: doks.length, ordner: Object.keys(ordner).map((o) => ({ ordner: o, anzahl: ordner[o] })),
      ausgewertet: ausw && Array.isArray(ausw.dokumente) ? ausw.dokumente.length : 0 },
    link: deepLink(ctx.basis, z.id, 'objekt'), link_bewertung: deepLink(ctx.basis, z.id, 'bewertung'),
    hinweis: 'Steckbrief aus den in DealPilot gespeicherten Werten (quelle App) bzw. denselben Rechenkernen (quelle Kern). '
      + 'Score-Stufen wörtlich. Nichts nachrechnen, nichts schätzen. Den Link zum Objekt nennen.'
  };
}

/* ── objekte_vergleich ────────────────────────────────────────────────── */
async function objekte_vergleich(ctx, a) {
  const ids = Array.from(new Set(((a || {}).ids || []).map(String))).slice(0, 6);
  if (ids.length < 2) return { ok: false, art: 'vergleich', hinweis: 'Für einen Vergleich mindestens zwei ids aus objekte_liste angeben (höchstens sechs).' };
  const objekte = [], fehlt = [];
  const sopt = await _scoreOpt(ctx.userId);
  for (const id of ids) {
    const s = await objekt_steckbrief(Object.assign({}, ctx, { merkeObjekt: () => {}, uiMeta: null, _scoreOpt: sopt, _ohneZusatz: true }), { id: id });
    if (!s.ok) { fehlt.push(id); continue; }
    objekte.push({ id: s.id, bezeichnung: s.objekt.bezeichnung, adresse: s.objekt.adresse, objektnummer: s.objekt.objektnummer, objektart: s.objekt.objektart,
      status_text: s.objekt.status_text, baujahr: s.objekt.baujahr, wohnflaeche_m2: s.objekt.wohnflaeche_m2, kaufpreis: s.kauf.kaufpreis,
      kaufpreis_je_m2: s.kauf.kaufpreis_je_m2, ist_miete_monat: s.miete.ist_monat, bruttorendite_pct: s.kennzahlen.bruttorendite_pct.wert,
      nettorendite_pct: s.kennzahlen.nettorendite_pct.wert, cashflow_vor_steuer_jahr: s.kennzahlen.cashflow_vor_steuer_jahr.wert,
      cashflow_nach_steuer_jahr: s.kennzahlen.cashflow_nach_steuer_jahr.wert, dscr: s.kennzahlen.dscr.wert, ltv_pct: s.kennzahlen.ltv_pct.wert,
      dealscore: s.scores.dealscore.punkte, dealscore_stufe: s.scores.dealscore.stufe,
      investor_deal_score: s.scores.investor_deal_score.punkte, investor_stufe: s.scores.investor_deal_score.stufe,
      score_anzeige: s.scores.anzeige,   /* v6030 */
      investment_score: s.scores.investor_deal_score.zwei ? s.scores.investor_deal_score.zwei.investment.punkte : null,
      finanzierungs_score: s.scores.investor_deal_score.zwei ? s.scores.investor_deal_score.zwei.finanzierung.punkte : null,
      link: s.link });
  }
  if (objekte.length < 2) return { ok: false, art: 'vergleich', nicht_gefunden: fehlt, hinweis: 'Zu wenige Objekte gefunden. Nimm die ids aus objekte_liste.' };
  /* v6050 · je Objekt entscheidet scoreBlock (Investor Deal Score auch ohne Plan-Merkmal, wenn kein DealPilot-Score gespeichert ist) */
  const anz = objekte.every((o) => o.score_anzeige === 'investor') ? 'investor' : objekte.some((o) => o.score_anzeige === 'investor') ? 'gemischt' : 'dealpilot';
  return { ok: true, art: 'vergleich', anzahl: objekte.length, score_anzeige: sopt.investor ? 'investor' : anz, objekte: objekte, nicht_gefunden: fehlt.length ? fehlt : undefined,
    hinweis: 'Vergleich aus den gespeicherten Werten der App. Die Messgröße nennen, wenn du ein Objekt als besser bezeichnest.' };
}

/* ── score_detail ─────────────────────────────────────────────────────── */
async function score_detail(ctx, a) {
  const z = await _zeile(ctx.userId, (a || {}).id);
  if (!z) return { ok: false, art: 'score', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(z.id);
  const markt = await _markt(ctx.userId, z.id, z.data);
  let k = null;
  try { k = await _kern(ctx.userId, z.data, markt); } catch (e) { k = null; }
  const kopf = dialog().objektSteckbrief(z);
  return Object.assign({ ok: true, art: 'score', id: z.id, adresse: _adresse(z.data), objektnummer: kopf.objektnummer, status_text: kopf.status_text },
    scoreBlock(z.data, k && k.ok ? k : null, k && k.ok && k.profil ? k.profil.name : null, await _scoreOpt(ctx.userId)),
    { lage_abgleich: einordnung().lageAbgleich(z.data, z.id),   /* v6100 · E2 */
      fehlt: k && !k.ok ? k.fehlt : undefined, link: deepLink(ctx.basis, z.id, 'bewertung'),
      hinweis: 'Wie Tab Bewertung: gespeicherter DealPilot-Score und Investor Deal Score mit Kategorien, Gewichten und Punkten. '
        + 'teilscores sind die Zerlegung desselben Kerns aus den gespeicherten Eingaben (kern_passt sagt, ob sie die gespeicherte Zahl trifft). '
        + 'optimierung nennt die Teilscores mit dem größten Hebel. Stufen wörtlich, nichts nachrechnen.' });
}

/* ── Quick-Check ──────────────────────────────────────────────────────── */
const QC_EINGABE = ['kaufpreis', 'nettokaltmiete_monat', 'wohnflaeche', 'plz', 'ort', 'objektart', 'baujahr', 'zins', 'tilgung', 'eigenkapital_quote',
  'bewirtschaftung_nicht_umlagefaehig_jahr', 'bewirtschaftung_prozent_der_miete', 'lageklasse'];
function _qcArgs(a) { const o = {}; QC_EINGABE.forEach((k) => { if (a && a[k] != null && a[k] !== '') o[k] = a[k]; }); return o; }

async function quickcheck_auswertung(ctx, a) {
  const ein = _qcArgs(a);
  const sc = await mcpW().finde('schnellcheck').fn(ctx, ein);   /* derselbe Aufruf wie das Werkzeug schnellcheck */
  if (!sc || !sc.ok) return Object.assign({ art: 'quickcheck', eingaben: ein }, sc || { ok: false });
  const K = sc.kennzahlen || {}, Q = sc.quickcheck || {};
  const bwk = K.bewirtschaftung_nicht_umlagefaehig_jahr;
  return {
    ok: true, art: 'quickcheck', gespeichert: false, eingaben: ein,
    annahmen: sc.annahmen || [], profil: sc.profil ? sc.profil.name : null,
    wirtschaftlichkeit: { kaufpreis: K.kaufpreis, nebenkosten: K.nebenkosten, nebenkosten_vollstaendig: K.nebenkosten_vollstaendig,
      gesamtinvestition: K.gesamtinvest, jahreskaltmiete: K.nkm_jahr, faktor: K.faktor },
    rendite: { bruttorendite_pct: K.bruttorendite, nettorendite_pct: K.nettorendite },
    cashflow: { vor_steuer_monat: K.cashflow_vor_steuer_monat, nach_steuer_monat: K.cashflow_nach_steuer_monat,
      teile_jahr: K.kapitaldienst_jahr != null ? { miete: K.nkm_jahr, bewirtschaftung_nicht_umlagefaehig: bwk != null ? -bwk : null,
        kapitaldienst: -K.kapitaldienst_jahr, cashflow_vor_steuer: K.cashflow_vor_steuer_monat != null ? r2(K.cashflow_vor_steuer_monat * 12) : null } : null },
    finanzierung: { darlehen: K.darlehen, eigenkapital: K.eigenkapital, ek_bedarf: K.ek_bedarf, kapitaldienst_jahr: K.kapitaldienst_jahr, dscr: K.dscr, ltv_pct: K.ltv },
    laufende_kosten: { bewirtschaftung_jahr: K.bewirtschaftung_jahr, nicht_umlagefaehig_jahr: bwk },
    mietpotenzial: (Q.teilnoten || []).filter((t) => /miet/i.test(t.key + ' ' + t.was)).map((t) => ({ name: t.was, punkte: t.punkte, grundlage: t.grundlage })),
    score: { punkte: Q.score, stufe: stufeZu(Q.score), teilscores: (Q.teilnoten || []).map((t) => ({ name: t.was, punkte: t.punkte, gewicht: t.gewicht, grundlage: t.grundlage })),
      fehlt: Q.fehlt || null, deckel: Q.grenze || null },
    ampel: Q.kennzahlen_ampel || null,
    chancen_risiken: Q.gruende || [],
    empfehlung: { urteil: Q.empfehlung || null, text: Q.empfehlung_text || null, zielpreis: Q.zielpreis != null ? Q.zielpreis : null,
      zielpreis_grund: Q.zielpreis_grund || null, noetige_preissenkung_pct: Q.noetige_preissenkung_pct != null ? Q.noetige_preissenkung_pct : null },
    folgeaktionen: [
      { werkzeug: 'quickcheck_uebernehmen', text: 'Als neues Objekt anlegen (schreibend, mit Bestätigung)' },
      { werkzeug: 'quickcheck_zuordnen', text: 'Einem bestehenden Objekt zuordnen (schreibend, mit Rückfrage)' },
      { werkzeug: 'quickcheck_auswertung', text: 'Annahmen ändern und neu rechnen' }],
    hinweis: sc.hinweis
  };
}

/* Felder der App aus den Quick-Check-Eingaben. Nur, was angegeben ist. */
function _qcFelder(a) {
  const f = {};
  const n = (v) => (v == null || v === '' ? null : Number(String(v).replace(',', '.')));
  if (n(a.kaufpreis) > 0) f.kp = String(Math.round(n(a.kaufpreis)));
  if (n(a.nettokaltmiete_monat) > 0) f.nkm = String(n(a.nettokaltmiete_monat)).replace('.', ',');
  if (n(a.wohnflaeche) > 0) f.wfl = String(n(a.wohnflaeche)).replace('.', ',');
  if (a.plz) f.plz = String(a.plz).replace(/\D/g, '').slice(0, 5);
  if (a.ort) f.ort = String(a.ort).slice(0, 80);
  if (a.strasse) f.str = String(a.strasse).slice(0, 120);
  if (a.hausnummer) f.hnr = String(a.hausnummer).slice(0, 12);
  if (a.objektart) f.objart = String(a.objektart).toUpperCase().slice(0, 8);
  if (n(a.baujahr) > 1700) f.baujahr = String(Math.round(n(a.baujahr)));
  if (n(a.zins) != null) f.d1z = String(n(a.zins)).replace('.', ',');
  if (n(a.tilgung) != null) f.d1t = String(n(a.tilgung)).replace('.', ',');
  if (n(a.bewirtschaftung_nicht_umlagefaehig_jahr) != null) f.nul_sonst = String(n(a.bewirtschaftung_nicht_umlagefaehig_jahr)).replace('.', ',');
  if (a.lageklasse) f.lageklasse = String(a.lageklasse).toUpperCase().charAt(0);
  return f;
}
const QC_SCHREIB_PARAM = { strasse: { type: 'string' }, hausnummer: { type: 'string' },
  akquise_vorgang: { type: 'string', maxLength: 40, description: 'v7250 · vorgang aus akquise_expose: die dort aus allen Unterlagen gelesenen weiteren Werte gehen mit (ohne Neueinlesen, mit Fundstelle), die Eckdaten des Quick-Checks bleiben' },
  einlesen_vorgang: { type: 'string', maxLength: 40, description: 'v7310 · vorgang aus unterlagen_hochladen (Quick-Check mit hochgeladenen Unterlagen): wie akquise_vorgang, weitere Werte und Sonderumlagen über die Kette der App' } };

async function quickcheck_uebernehmen(ctx, a) {
  a = a || {};
  const qcF = _qcFelder(a);
  if (!qcF.kp || !qcF.nkm) return { ok: false, art: 'aktion', hinweis: 'Kaufpreis und Nettokaltmiete fehlen. Nimm die Eingaben aus quickcheck_auswertung.' };
  /* v7250 · gehaltene Werte des Akquise-Vorgangs: weitere Felder aus den Unterlagen, die Eckdaten des Quick-Checks bleiben */
  let g = null;
  const vg = a.akquise_vorgang || a.einlesen_vorgang;   /* v7310 · auch der Vorgang aus unterlagen_hochladen */
  /* v7370 · Marcel 10.12.2026: „wenn man es übernimmt das normale der ist zustand übernommen wird“. Mit Mieterliste im Vorgang wird
     die Miete ohne Neuvermietung der leeren Wohnung übernommen (qcMieten.istAus, auch wenn Claude die Miete nach „Neu rechnen“
     schickt), und die Wohnungen gehen mit Ist und Leerstand als _mfh.einheiten mit (Format der App, unterlagen.js einheitenAus). */
  let istV = null;
  if (vg) { try { istV = await require('./qcMieten').istFuerUebernahme(ctx, vg, Number(String(a.nettokaltmiete_monat).replace(',', '.'))); } catch (e) { istV = null; } }
  if (istV && istV.korrigiert && istV.monat > 0) qcF.nkm = String(istV.monat).replace('.', ',');
  if (vg) { try { g = await require('./akquise').gehalteneWerte(ctx.userId, vg, qcF, qcF.nul_sonst != null ? 'immer' : a.hausgeld_monat, { einlesen: !a.akquise_vorgang }); } catch (e) { g = null; } }
  const felder = Object.assign({}, g ? g.uebernehmen : {}, qcF);
  const ausUnterlagen = g && g.liste.length ? g.liste : undefined, abweichend = g && g.abweichend.length ? g.abweichend : undefined;
  const su = g && g.sonderumlagen ? g.sonderumlagen : null;
  const suZeigen = su ? { alt: su.alt, neu: su.neu, hinweise: su.hinweise.length ? su.hinweise : undefined } : undefined;
  const hgHinweise = g && g.hausgeld_hinweise && g.hausgeld_hinweise.length ? g.hausgeld_hinweise : undefined;
  /* v7300 · Unterlagen des Vorgangs im Zwischenspeicher: gehen bei der Übernahme in die Ablage des neuen Objekts (Ordner nach Art und Jahr) */
  let zwDateien = [];
  if (a.akquise_vorgang) zwDateien = await require('./dokumente').vorgangDateien(ctx.userId, a.akquise_vorgang).catch(() => []);
  const ablageText = zwDateien.length ? zwDateien.length + ' Datei(en) aus dem Zwischenspeicher gehen in die Ablage des neuen Objekts, Ordner nach Art und Jahr' : undefined;
  const artO = String(felder.objart || '').toUpperCase();
  const einheitenIst = istV && istV.einheiten && istV.einheiten.length && !/^(ETW|EFH|DHH|RH)$/.test(artO) ? istV.einheiten : null;   /* wie object-actions.js: ETW/EFH ohne Einheiten */
  const istText = { miete: istV && istV.korrigiert ? istV.text : undefined,
    wohnungen: einheitenIst ? einheitenIst.length + ' Wohnungen aus der Mieterliste mit heutiger Miete' + (istV.leer ? ', ' + istV.leer + ' leer (bleibt leer)' : '') : undefined };
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'aktion', rueckfrage: true, nicht_ausgefuehrt: true, felder: felder, ist_zustand: istText.miete || istText.wohnungen ? istText : undefined,
      aus_unterlagen: ausUnterlagen, abweichend_in_unterlagen: abweichend, sonderumlagen: suZeigen, hausgeld_hinweise: hgHinweise, ablage: ablageText,
      regel: g ? 'Eckdaten aus dem Quick-Check bleiben, weitere Felder aus den Unterlagen mit Fundstelle (alt leer, neu laut Unterlage).' : undefined,
      hinweis: 'Noch NICHTS angelegt. Frag den Nutzer, ob DealPilot mit diesen Feldern ein neues Objekt anlegen soll, und rufe erst nach seinem Ja '
        + 'quickcheck_uebernehmen mit denselben Angaben und bestaetigt:true auf. Prozentangaben zur Bewirtschaftung werden nicht übernommen.' };
  }
  const W = mcpW();
  const r = await W.aufrufen({ user_id: ctx.userId, zustand: {} }, 'objekt_anlegen', { felder: felder, beschreibung: '', bestaetigt: true }, ctx.basis, { intern: true });   /* v6020 · eigener Aufruf ist schon bestätigt */
  const e = r.ergebnis || {};
  if (r.ctx && r.ctx.letztesObjekt) ctx.merkeObjekt(r.ctx.letztesObjekt);
  let suGeschrieben;
  if (e.ok && e.id && su && su.weg_su_neu) {   /* v7260 · Sonderumlagen ins versteckte Feld weg_su, wie akquise_anlegen */
    try { await require('../../db/pool').query("UPDATE objects SET data = COALESCE(data, '{}'::jsonb) || jsonb_build_object('weg_su', $3::text), version = version + 1, updated_at = NOW() WHERE id = $1 AND user_id = $2",
      [e.id, ctx.userId, su.weg_su_neu]); suGeschrieben = su.neu; } catch (err) { suGeschrieben = { fehler: 'Sonderumlagen nicht gespeichert' }; }
  }
  let wohnungenGeschrieben;
  if (e.ok && e.id && einheitenIst) {   /* v7370 · Ist je Wohnung, ins Feld _mfh wie die App (storage.js lädt es als window._dpMfh) */
    try { await require('../../db/pool').query("UPDATE objects SET data = COALESCE(data, '{}'::jsonb) || jsonb_build_object('_mfh', $3::jsonb), version = version + 1, updated_at = NOW() WHERE id = $1 AND user_id = $2",
      [e.id, ctx.userId, JSON.stringify({ einheiten: einheitenIst, gebaeude: {} })]); wohnungenGeschrieben = istText.wohnungen; } catch (err) { wohnungenGeschrieben = 'Wohnungen nicht gespeichert'; }
  }
  let abgelegt;
  if (e.ok && e.id && zwDateien.length) {
    try { const ins = await require('./dokumente').dateienInsObjekt(ctx.userId, zwDateien, e.id); abgelegt = { dateien: ins.abgelegt, fehler: ins.fehler.length ? ins.fehler : undefined };
      await require('./dokumente').vorgangUebernommen(ctx.userId, a.akquise_vorgang, e.id); } catch (err) { abgelegt = { fehler: ['Ablage nicht möglich'] }; }
  }
  return Object.assign({ art: 'aktion', aktion: 'angelegt', aus_unterlagen: ausUnterlagen, sonderumlagen: suGeschrieben, hausgeld_hinweise: hgHinweise, abgelegt: abgelegt,
    ist_zustand: istText.miete || wohnungenGeschrieben ? { miete: istText.miete, wohnungen: wohnungenGeschrieben } : undefined }, e,
    e.ok && e.id ? { link: deepLink(ctx.basis, e.id, 'objekt'),
      /* v7370 · Zielbild als eigener Schritt mit eigener Rückfrage */
      naechster_schritt: { werkzeug: 'zielbild_festlegen', arguments: { id: e.id }, frage: 'Soll ich für das neue Objekt Soll und Zielbild festlegen (Bestand als Soll, Neuvermietung als Zielbild)? Zuerst zeige ich dir den Vorschlag.' } } : {});
}

async function quickcheck_zuordnen(ctx, a) {
  a = a || {};
  const felder = _qcFelder(a);
  if (!UUID.test(String(a.id || ''))) return { ok: false, art: 'aktion', hinweis: 'id des Objekts fehlt (objekte_liste).' };
  if (!Object.keys(felder).length) return { ok: false, art: 'aktion', hinweis: 'Keine Angaben zum Übernehmen.' };
  const W = mcpW();
  const r = await W.aufrufen({ user_id: ctx.userId, zustand: {} }, 'felder_aendern',
    { id: a.id, felder: felder, beschreibung: 'Werte aus dem Quick-Check übernehmen', bestaetigt: a.bestaetigt === true }, ctx.basis, { intern: true });   /* v6020 · Vorschau bzw. bestätigter eigener Aufruf */
  return Object.assign({ art: 'aktion', aktion: 'zugeordnet', felder: felder }, r.ergebnis || {}, { link: deepLink(ctx.basis, a.id, 'objekt') });
}

/* ── Schemas ──────────────────────────────────────────────────────────── */
const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const N = { type: ['number', 'null'] }, S = { type: ['string', 'null'] };
const STUFE = { type: ['object', 'null'], properties: { wort: { type: 'string' }, versal: { type: 'string' }, farbe: { type: 'string' } } };
const WQ = { type: 'object', properties: { wert: N, quelle: S } };
const SCORE_TEIL = {
  dealscore: { type: 'object', properties: { punkte: N, stufe: STUFE, teilscores: { type: ['array', 'null'] } } },
  investor_deal_score: { type: 'object', properties: { punkte: N, stufe: STUFE, gerechnet: { type: 'boolean' }, kategorien: { type: ['array', 'null'] } } },
  empfehlung: S, begruendungen: { type: 'array', items: { type: 'string' } }
};
function schema(props, req) {
  return { type: 'object', properties: Object.assign({ ok: { type: 'boolean' }, art: { type: 'string' }, hinweis: S }, props || {}), required: ['ok', 'art'].concat(req || []) };
}
/* Parameter von schnellcheck erst beim Gebrauch lesen: mcpWerkzeuge lädt dieses Modul selbst (kein Kreis beim Laden) */
let _qcp = null;
function qcParameter() { return _qcp || (_qcp = JSON.parse(JSON.stringify(mcpW().EIGENE.find((w) => w.name === 'schnellcheck').parameter))); }

const WERKZEUGE = [
  { name: 'objekt_steckbrief', stufe: 'lesen', fn: objekt_steckbrief, titel: 'Objektsteckbrief',
    beschreibung: 'Steckbrief eines Objekts auf einen Blick, mit Ansicht im DealPilot-Design: Titelbild, Adresse, Objektart, Kaufpreis, Fläche, '
      + 'Einheiten, Baujahr, €/m², Gesamtbewertung (Score mit Stufe, Empfehlung, Stärken, Risiken, nächste Schritte, nur aus gespeicherten Auswertungen), '
      + 'Ist-, Soll- und Vergleichsmiete, Brutto- und Nettorendite, Cashflow, DSCR, LTV, Score (im Investor-Paket der Investor Deal Score in Investment '
      + 'und Finanzierung mit allen Kennzahlen), Marktberichte des Objekts mit Ergebnis und Spanne, Status, Dokumente und Link zum Objekt in DealPilot. '
      + 'Werte wie in der App gespeichert.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false },
    ausgabe: schema({ id: S, gesamtbewertung: { type: ['object', 'null'] }, marktberichte: { type: ['object', 'null'] }, objekt: { type: 'object' }, kauf: { type: 'object' }, miete: { type: 'object' },
      kennzahlen: { type: 'object', properties: { bruttorendite_pct: WQ, nettorendite_pct: WQ, cashflow_vor_steuer_jahr: WQ, cashflow_nach_steuer_jahr: WQ, dscr: WQ, ltv_pct: WQ } },
      finanzierung: { type: 'object' }, scores: { type: 'object', properties: SCORE_TEIL }, chancen: { type: 'array' }, risiken: { type: 'array' },
      dokumente: { type: 'object' }, link: S }) },
  { name: 'objekte_vergleich', stufe: 'lesen', fn: objekte_vergleich, titel: 'Objekte vergleichen',
    beschreibung: 'Vergleicht zwei bis sechs Objekte nebeneinander (Kaufpreis, €/m², Miete, Renditen, Cashflow, DSCR, LTV, beide Scores mit Stufe), '
      + 'als Tabelle und Karten. Werte wie in der App gespeichert.',
    parameter: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 6, description: 'Objekt-UUIDs aus objekte_liste' } },
      required: ['ids'], additionalProperties: false },
    ausgabe: schema({ anzahl: N, objekte: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, adresse: S, dealscore: N, investor_deal_score: N } } } }) },
  { name: 'score_detail', stufe: 'lesen', fn: score_detail, titel: 'Score im Detail',
    beschreibung: 'Deal Score und Investor Deal Score eines Objekts wie im Tab Bewertung: alle Kategorien und Kennzahlen mit Gewicht, Punkten und Wert, '
      + 'Begründungen, Kennzahlen-Ampel, Empfehlung, Zielpreis und die Teilscores mit dem größten Optimierungspotenzial.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false },
    ausgabe: schema(Object.assign({ id: S, adresse: S, optimierung: { type: ['array', 'null'] }, link: S }, SCORE_TEIL)) },
  { name: 'quickcheck_auswertung', stufe: 'lesen', fn: quickcheck_auswertung, titel: 'Quick-Check mit Gesamtauswertung',
    beschreibung: 'Quick-Check aus Eckdaten mit vollständiger Gesamtauswertung und Ansicht: Eingaben, Annahmen (auch Kaufnebenkosten), Wirtschaftlichkeit, '
      + 'Rendite, Cashflow mit Zusammensetzung, Finanzierung, laufende Kosten, Score mit Teilscores, Ampel, Chancen und Risiken, Empfehlung und Zielpreis. '
      + 'Dieselben Zahlen wie schnellcheck (dieselben Kerne wie der Quick-Check der App). Nichts wird gespeichert. Mit geänderten Annahmen erneut aufrufen.',
    get parameter() { return qcParameter(); },
    ausgabe: schema({ eingaben: { type: 'object' }, annahmen: { type: 'array' }, wirtschaftlichkeit: { type: 'object' }, rendite: { type: 'object' },
      cashflow: { type: 'object' }, finanzierung: { type: 'object' }, score: { type: 'object', properties: { punkte: N, stufe: STUFE } }, empfehlung: { type: 'object' } }) },
  { name: 'quickcheck_uebernehmen', stufe: 'schreiben', fn: quickcheck_uebernehmen, titel: 'Quick-Check als Objekt anlegen',
    beschreibung: 'Legt aus den Eingaben eines Quick-Checks ein neues Objekt in DealPilot an (Kaufpreis, Miete, Fläche, Ort, Art, Baujahr, Zins, Tilgung, '
      + 'nicht umlagefähige Kosten). Ohne bestaetigt:true nur die Rückfrage mit den Feldern. Objektgrenze des Pakets gilt.',
    get parameter() { return { type: 'object', properties: Object.assign({}, qcParameter().properties, QC_SCHREIB_PARAM), required: ['kaufpreis', 'nettokaltmiete_monat'], additionalProperties: false }; },
    ausgabe: schema({ id: S, felder: { type: 'object' }, link: S }) },
  { name: 'quickcheck_zuordnen', stufe: 'schreiben', fn: quickcheck_zuordnen, titel: 'Quick-Check einem Objekt zuordnen',
    beschreibung: 'Überträgt die Eingaben eines Quick-Checks auf ein bestehendes Objekt (über felder_aendern: belegte Felder werden zurückgemeldet statt überschrieben, '
      + 'mit Rückfrage).',
    get parameter() { return { type: 'object', properties: Object.assign({ id: OBJEKT_ID }, qcParameter().properties, QC_SCHREIB_PARAM), required: ['id'], additionalProperties: false }; },
    ausgabe: schema({ felder: { type: 'object' }, link: S }) }
];
const MIT_ANSICHT = { objekt_steckbrief: true, objekte_vergleich: true, score_detail: true, quickcheck_auswertung: true };
/* v6090 · quickcheck_auswertung kommt aus services/mcp/quickcheck.js: dieselbe Auswertung wie der Quick-Check der App
   (js/qc-auswertung.js, gespiegelt), eigene Ansicht ui://dealpilot/quickcheck-v6090.html. Übernehmen und Zuordnen bleiben hier. */
const QC = require('./quickcheck');
WERKZEUGE.splice(WERKZEUGE.findIndex((w) => w.name === 'quickcheck_auswertung'), 1, QC.WERKZEUG);
/* v6030 · Steuerverlauf, Objekt-Cockpit, Jahresabschluss (services/mcp/jahr.js) mit derselben Ansicht */
require('./jahr').WERKZEUGE.forEach((w) => { WERKZEUGE.push(w); if (w.ansicht) MIT_ANSICHT[w.name] = true; });
/* v6050 · vorhandenen Marktbericht anzeigen (services/mcp/marktbericht.js), dieselbe Ansicht */
const MB = require('./marktbericht');
WERKZEUGE.push(MB.WERKZEUG); MIT_ANSICHT.marktbericht_anzeigen = true;
/* v6200 · eigene Ansicht ui://dealpilot/marktbericht-v6200.html im Aufbau des Profi-PDFs (w.uri), dazu die Liste aller Berichte des Kontos */
WERKZEUGE.push(MB.WERKZEUG_LISTE); MIT_ANSICHT.marktberichte_liste = true;
/* v6050c · geführter Jahresabgleich (services/mcp/jahresabgleich.js), dieselbe Ansicht */
WERKZEUGE.push(require('./jahresabgleich').WERKZEUG); MIT_ANSICHT.jahresabgleich_gefuehrt = true;
/* v6150 · Akquise-Pipeline als Board (services/mcp/pipeline.js), eigene Ansicht ui://dealpilot/pipeline-v6150.html */
const PIPE = require('./pipeline');
WERKZEUGE.push(PIPE.WERKZEUG_PIPELINE); MIT_ANSICHT.akquise_pipeline = true;
/* v6030 · Werkzeuge anderer Module mit eigener Ansicht (ohne outputSchema-Übernahme): Hochladen im Chat-Fenster */
const ANSICHT_FUER = { unterlagen_hochladen: HOCH_URI };
/* v6240 · geführte Eingabe, Mietleiter, ImmoMetrica (services/mcp/eingabe.js), eigene Ansicht ui://dealpilot/eingabe-v6240.html */
const EG = require('./eingabe');
EG.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = EG.UI_URI; });
/* v6370 · Start, Einrichtung, Neues Objekt, Quick-Check und Haus-Check geführt (services/mcp/einrichtung.js), eigene Ansicht ui://dealpilot/start-v6370.html */
const ER = require('./einrichtung');
ER.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = ER.UI_URI; });
/* v6410 · Verkauf, Termine, Versicherungen, Energie je Objekt (services/mcp/objektfragen.js), eigene Ansicht ui://dealpilot/objektfragen-v6410.html */
const OF = require('./objektfragen');
OF.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = OF.UI_URI; });
/* v6430 · hilfe_suchen mit Ansicht ui://dealpilot/hilfe-v6430.html (services/mcp/hilfe.js) */
const HI = require('./hilfe');
HI.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = HI.UI_URI; });
/* v6450 · Marktzinsen, Zielbild und Steuer je Objekt (services/mcp/strategie.js), eigene Ansicht ui://dealpilot/strategie-v6450.html */
const SG = require('./strategie');
SG.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = SG.UI_URI; });
/* v6460 · Mietpotenzial je Einheit und im Portfolio mit Ansicht ui://dealpilot/mietpotenzial-v6460.html (services/mcp/mietpotenzial.js) */
const MP = require('./mietpotenzial');
MP.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = MP.UI_URI; });
/* v6520 · Partner-Cockpit und Kunde mit Ansicht ui://dealpilot/partner-v6520.html (services/mcp/partner.js) */
const PA = require('./partner');
PA.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = PA.UI_URI; });
/* v7120 · Grobeinschätzung und Gegenprüfung der Akquise mit Ansicht ui://dealpilot/akquise-v7120.html (services/mcp/grob.js) */
const GR = require('./grob');
GR.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = GR.UI_URI; });
/* v7220 · Wohnung bewerten: Karte, Kauf- und Mietpreise je m², Aufbau der Vergleichsmiete, Stufen (services/mcp/bewertung.js) */
const BW = require('./bewertung');
BW.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = BW.UI_URI; });
/* v7390 · akquise_expose: Ansicht „Unterlagen geprüft“ (offene Risiken, Belastungen, Rücklage, Baulasten, Erledigtes, Hinweise, Argumente) */
const UL = require('./unterlagen');
UL.WERKZEUGE_MIT_ANSICHT.forEach((n) => { ANSICHT_FUER[n] = UL.UI_URI; });
function mitAnsicht(name) { return istVisuell(name) || !!ANSICHT_FUER[name]; }

/* ── Anbindung an tools/list, tools/call, resources ───────────────────── */
function istVisuell(name) { return !!WERKZEUGE.find((w) => w.name === name); }

/** tools/list: outputSchema und _meta.ui an die eigenen Einträge (die Liste baut mcpWerkzeuge.liste()). */
function listeErgaenzen(tools) {
  return (tools || []).map((t) => {
    if (ANSICHT_FUER[t.name]) return Object.assign({}, t, { _meta: { ui: { resourceUri: ANSICHT_FUER[t.name], visibility: ['model', 'app'] }, 'openai/outputTemplate': ANSICHT_FUER[t.name] } });
    const w = WERKZEUGE.find((x) => x.name === t.name);
    if (!w) return t;
    const aus = Object.assign({}, t, { outputSchema: w.ausgabe });
    if (MIT_ANSICHT[w.name]) aus._meta = { ui: { resourceUri: w.uri || UI_URI, visibility: ['model', 'app'] }, 'openai/outputTemplate': w.uri || UI_URI };   /* v6090 · w.uri */
    else aus._meta = { ui: { visibility: ['model', 'app'] } };
    if (w.stufe === 'schreiben') aus.annotations = Object.assign({}, t.annotations, { readOnlyHint: false, destructiveHint: w.name === 'quickcheck_zuordnen', idempotentHint: false });
    return aus;
  });
}

const RESSOURCEN = [{ uri: UI_URI, name: 'dealpilot-auswertung', title: 'DealPilot Auswertung', mimeType: UI_MIME,
  description: 'Ansicht für Steckbrief, Vergleich, Score, Quick-Check, Steuerverlauf, Objekt-Cockpit, Jahresabschluss und Marktbericht im DealPilot-Design (MCP App).' },
{ uri: HOCH_URI, name: 'dealpilot-hochladen', title: 'DealPilot Unterlagen hochladen', mimeType: UI_MIME,
  description: 'Unterlagen direkt im Chat an DealPilot hochladen (MCP App). Rückfall ist der Link auf die Hochlade-Seite.' }];
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }
/** connectDomains: nur der eigene DealPilot-Ursprung (für das Hochladen aus der Ansicht, v6030), sonst nichts. */
function herkunft(basis) { try { const u = new URL(String(basis || '')); return u.protocol === 'https:' || u.hostname === 'localhost' ? u.origin : null; } catch (e) { return null; } }
RESSOURCEN.push(QC.RESSOURCE);   /* v6090 */
RESSOURCEN.push(PIPE.RESSOURCE);   /* v6150 */
RESSOURCEN.push(MB.RESSOURCE);   /* v6200 */
const JAHR = require('./jahr');
RESSOURCEN.push(JAHR.RESSOURCE);   /* v6210 · Jahresabschluss je Objekt und Portfolio */
RESSOURCEN.push(EG.RESSOURCE);   /* v6240 · geführte Eingabe, Mietleiter, ImmoMetrica */
RESSOURCEN.push(ER.RESSOURCE);   /* v6370 · Start und Einrichtung */
RESSOURCEN.push(OF.RESSOURCE);   /* v6410 · Verkauf, Termine, Versicherungen, Energie */
RESSOURCEN.push(HI.RESSOURCE);   /* v6430 · Hilfe */
RESSOURCEN.push(SG.RESSOURCE);   /* v6450 · Marktzinsen, Zielbild, Steuer */
RESSOURCEN.push(MP.RESSOURCE);   /* v6460 · Mietpotenzial */
RESSOURCEN.push(PA.RESSOURCE);   /* v6520 · Partner-Cockpit */
RESSOURCEN.push(GR.RESSOURCE);   /* v7120 · Akquise: Grobeinschätzung und Gegenprüfung */
RESSOURCEN.push(BW.RESSOURCE);   /* v7220 · Wohnung bewerten */
RESSOURCEN.push(UL.RESSOURCE);   /* v7390 · Unterlagen geprüft */
function ressourceLesen(uri, basis) {
  if (uri !== UI_URI && uri !== HOCH_URI && uri !== QC.UI_URI && uri !== PIPE.UI_URI && uri !== MB.UI_URI && uri !== JAHR.JA_URI && uri !== EG.UI_URI && uri !== ER.UI_URI && uri !== OF.UI_URI && uri !== HI.UI_URI && uri !== SG.UI_URI && uri !== MP.UI_URI && uri !== PA.UI_URI && uri !== GR.UI_URI && uri !== BW.UI_URI && uri !== UL.UI_URI) return null;
  const o = herkunft(basis);
  return { contents: [{ uri: uri, mimeType: UI_MIME, text: uri === QC.UI_URI ? QC.uiHtml() : (uri === PIPE.UI_URI ? PIPE.uiHtml() : (uri === MB.UI_URI ? MB.uiHtml() : (uri === JAHR.JA_URI ? JAHR.uiHtml() : (uri === EG.UI_URI ? EG.uiHtml() : (uri === ER.UI_URI ? ER.uiHtml() : (uri === OF.UI_URI ? OF.uiHtml() : (uri === HI.UI_URI ? HI.uiHtml() : (uri === SG.UI_URI ? SG.uiHtml() : (uri === MP.UI_URI ? MP.uiHtml() : (uri === PA.UI_URI ? PA.uiHtml() : (uri === GR.UI_URI ? GR.uiHtml() : (uri === BW.UI_URI ? BW.uiHtml() : (uri === UL.UI_URI ? UL.uiHtml() : uiHtml()))))))))))))),
    _meta: { ui: { prefersBorder: true, csp: { connectDomains: o ? [o] : [], resourceDomains: [] } } } }] };
}

/* ── Text (Markdown) aus dem pseudonymisierten Ergebnis ───────────────── */
function _tab(kopf, zeilen) {
  return '| ' + kopf.map(zelle).join(' | ') + ' |\n|' + kopf.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n');
}
const _st = (p, s) => (p == null ? 'nicht gerechnet' : Math.round(p) + (s ? ' ' + s.wort : ''));
/* v6030 · Investor Deal Score in zwei Teilen (Gesamtwertung, Investment, Finanzierung, Gruppen mit Kennzahlen) */
function _investorMd(sc) {
  const i = sc.investor_deal_score, z = i.zwei, t = [];
  if (!z) {
    t.push(_tab(['Score', 'Punkte', 'Stufe'], [['Investor Deal Score', i.punkte == null ? 'nicht gerechnet' : Math.round(i.punkte), i.stufe ? i.stufe.wort : '']]));
  } else {
    t.push(_tab(['Investor Deal Score', 'Punkte', 'Stufe', 'Anteil'], [['Gesamtwertung', z.gesamt.punkte, z.gesamt.stufe ? z.gesamt.stufe.wort : '', ''],
      ['Investment-Score', z.investment.punkte, z.investment.stufe ? z.investment.stufe.wort : '', z.investment.anteil_pct != null ? String(z.investment.anteil_pct).replace('.', ',') + ' %' : ''],
      ['Finanzierungs-Score', z.finanzierung.punkte, z.finanzierung.stufe ? z.finanzierung.stufe.wort : '', z.finanzierung.anteil_pct != null ? String(z.finanzierung.anteil_pct).replace('.', ',') + ' %' : '']]));
    if (z.gesamt.empfehlung) t.push('**Empfehlung:** ' + z.gesamt.empfehlung + (z.gesamt.deckel ? '. Begrenzt: ' + z.gesamt.deckel : ''));
    const zeilen = [];
    [['Investment', z.investment], ['Finanzierung', z.finanzierung]].forEach(([w, teil]) => teil.gruppen.forEach((g) => {
      zeilen.push([w, '**' + g.name + '**', '', g.punkte]);
      g.kennzahlen.forEach((k) => zeilen.push([w, k.name, k.wert == null ? 'keine Angabe' : String(k.wert).replace('.', ',') + (k.einheit ? ' ' + k.einheit : ''), k.punkte == null ? '' : k.punkte]));
    }));
    if (zeilen.length) t.push('**Gruppen und Kennzahlen**\n\n' + _tab(['Teil', 'Gruppe bzw. Kennzahl', 'Wert', 'Punkte'], zeilen));
  }
  if (sc.begruendungen && sc.begruendungen.length) t.push('**Begründungen**\n' + sc.begruendungen.map((b) => '- ' + b).join('\n'));
  return t.join('\n\n');
}
function _scoreMd(sc) {
  if (sc.anzeige === 'investor') return _investorMd(sc);
  const t = [];
  t.push(_tab(['Score', 'Punkte', 'Stufe'], [['DealPilot-Score', sc.dealscore.punkte == null ? 'nicht gespeichert' : Math.round(sc.dealscore.punkte), sc.dealscore.stufe ? sc.dealscore.stufe.wort : ''],
    ['Investor Deal Score', sc.investor_deal_score.gerechnet && sc.investor_deal_score.punkte != null ? Math.round(sc.investor_deal_score.punkte) : 'nicht gerechnet',
      sc.investor_deal_score.stufe && sc.investor_deal_score.gerechnet ? sc.investor_deal_score.stufe.wort : '']]));
  if (sc.dealscore.teilscores) t.push('**Teilscores DealPilot-Score**' + (sc.dealscore.profil ? ' (Profil ' + sc.dealscore.profil + ')' : '') + '\n\n'
    + _tab(['Teilscore', 'Punkte', 'Gewicht', 'Grundlage'], sc.dealscore.teilscores.map((x) => [x.name, x.punkte == null ? 'entfällt' : String(x.punkte).replace('.', ','), x.gewicht + ' %', x.grundlage || ''])));
  if (sc.investor_deal_score.kategorien) {
    t.push('**Investor Deal Score je Kategorie**\n\n' + _tab(['Kategorie', 'Punkte', 'Stufe'], sc.investor_deal_score.kategorien.map((c) => [c.name, c.punkte == null ? '' : Math.round(c.punkte), c.stufe ? c.stufe.wort : ''])));
    t.push(_tab(['Kategorie', 'Kennzahl', 'Wert', 'Punkte', 'Gewicht'], [].concat.apply([], sc.investor_deal_score.kategorien.map((c) => c.kennzahlen.map((k) =>
      [c.name, k.name, k.wert == null ? '' : String(k.wert).replace('.', ',') + (k.einheit ? ' ' + k.einheit : ''), k.punkte == null ? '' : Math.round(k.punkte), k.gewicht == null ? '' : k.gewicht + ' %'])))));
  }
  if (sc.empfehlung) t.push('**Empfehlung:** ' + sc.empfehlung + (sc.empfehlung_text ? '. ' + sc.empfehlung_text : ''));
  if (sc.begruendungen && sc.begruendungen.length) t.push('**Begründungen**\n' + sc.begruendungen.map((b) => '- ' + b).join('\n'));
  if (sc.optimierung) t.push('**Größter Hebel**\n' + sc.optimierung.map((o) => '- ' + o.name + ': bis zu ' + String(o.wirkung_auf_score).replace('.', ',') + ' Punkte').join('\n'));
  return t.join('\n\n');
}
/* v6050 · Gesamtbewertung als Text */
const _pilotInGesamt = (e) => !!(e.gesamtbewertung && (e.gesamtbewertung.staerken_quelle === 'Pilot-Analyse' || e.gesamtbewertung.risiken_quelle === 'Pilot-Analyse'));
function _gesamtMd(g) {
  if (!g) return '';
  const t = ['### Gesamtbewertung'];
  if (g.score) t.push('**' + g.score.name + ': ' + g.score.punkte + (g.score.stufe ? ' ' + g.score.stufe.wort : '') + '**' + (g.empfehlung ? ' · Empfehlung: ' + g.empfehlung.text + (g.empfehlung.zusatz ? ' (' + g.empfehlung.zusatz + ')' : '') : ''));
  else if (g.empfehlung) t.push('**Empfehlung:** ' + g.empfehlung.text);
  if (g.bestand) t.push('Objekt im Bestand: keine Kaufempfehlung und kein Zielkaufpreis, sondern halten und optimieren.' + (g.hebel && g.hebel.length ? '\n' + g.hebel.map((x) => '- ' + x).join('\n') : ''));   /* v6100 · E1 */
  if (g.fazit) t.push(g.fazit + (g.pilot_stand ? ' (Pilot-Analyse, Stand ' + g.pilot_stand + ')' : ''));
  const st = (q) => q + (q === 'Pilot-Analyse' && g.pilot_stand ? ', Stand ' + g.pilot_stand : '');
  if (g.staerken.length) t.push('**Stärken** (' + st(g.staerken_quelle) + ')\n' + g.staerken.map((x) => '- ' + x).join('\n'));
  if (g.risiken.length) t.push('**Risiken** (' + st(g.risiken_quelle) + ')\n' + g.risiken.map((x) => '- ' + x).join('\n'));
  if (g.naechste_schritte.length) t.push('**Nächste Schritte**\n' + g.naechste_schritte.map((x) => '- ' + x.text + (x.faellig ? ' (' + x.faellig + ')' : '')).join('\n'));
  return t.join('\n\n') + '\n\n';
}
/* v6100 · E2 Lageabgleich, E5 Steuer als Text */
function datumDe(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(iso || ''); }
function _lageMd(l) {
  if (!l || !l.zeilen || !l.zeilen.length) return '';
  return '**Lage: eigene Eingabe und Marktbericht**' + (l.bericht_datum ? ' (Bericht vom ' + l.bericht_datum + ')' : '') + '\n\n'
    + _tab(['Merkmal', 'Eigene Eingabe (zählt)', 'Marktbericht', ''], l.zeilen.map((z) => [z.merkmal, z.eingabe || 'nicht eingetragen', (z.bericht_stufe || '') + ' (' + z.bericht_wert + ')', z.zeichen])) + '\n\n';
}
function _steuerMd(s) {
  if (!s || !s.erklaerung) return '';
  return '**Steuer:** ' + (s.halter ? s.halter + ', ' : '') + s.steuerart + '. ' + s.erklaerung + '\n\n';
}
function markdown(e) {
  if (UL.art(e)) return UL.markdown(e);   /* v7390 · akquise_expose */
  if (BW.art(e)) return BW.markdown(e);   /* v7220 */
  if (GR.art(e)) return GR.markdown(e);   /* v7120 */
  if (PA.art(e)) return PA.markdown(e);   /* v6520 */
  if (MP.art(e)) return MP.markdown(e);   /* v6460 */
  if (SG.art(e)) return SG.markdown(e);   /* v6450 */
  if (HI.art(e)) return HI.markdown(e);   /* v6430 */
  if (OF.art(e)) return OF.markdown(e);   /* v6410 */
  if (ER.art(e)) return ER.markdown(e);   /* v6370 · Start und Einrichtung, auch die Rückfrage des Tors */
  if (EG.art(e)) return EG.markdown(e);   /* v6240 · auch die Rückfrage des Tors (vorschau.ergebnis) */
  if (!e || e.ok === false) return (e && e.hinweis) || 'Keine Auswertung.';
  if (e.art === 'marktbericht') return require('./marktbericht').markdown(e);
  if (e.art === 'marktberichte') return require('./marktbericht').listeKontoMd(e);   /* v6200 */
  if (e.art === 'pipeline') return PIPE.markdown(e);   /* v6150 */
  if (e.art === 'steckbrief') {
    const o = e.objekt, kz = e.kennzahlen;
    const w = (x, f) => (x && x.wert != null ? f(x.wert) + (x.quelle === 'Kern' ? ' (Kern)' : '') : 'nicht hinterlegt');
    return '## ' + o.bezeichnung + '\n' + o.adresse + ' · ' + (o.objektart || 'Objektart offen') + ' · ' + (o.status_text || '') + (o.objektnummer ? ' · Nr. ' + o.objektnummer : '') + '\n\n'
      + _tab(['Eckdaten', 'Wert'], [['Kaufpreis', eur(e.kauf.kaufpreis)], ['Wohnfläche', o.wohnflaeche_m2 ? String(o.wohnflaeche_m2).replace('.', ',') + ' m²' : 'nicht hinterlegt'],
        ['Einheiten', o.einheiten || 'nicht hinterlegt'], ['Baujahr', o.baujahr || 'nicht hinterlegt'], ['Kaufpreis je m²', eur(e.kauf.kaufpreis_je_m2)],
        ['Ist-Miete (kalt, Wohnung)', eur(e.miete.ist_monat) + ' im Monat' + (e.miete.ist_je_m2 ? ', ' + z2(e.miete.ist_je_m2) + ' €/m²' : '') + (e.miete.zusatz_monat ? ', dazu ' + eur(e.miete.zusatz_monat) + ' Zusatzmiete' : '')],
        ['Soll-Miete', e.miete.soll_monat != null ? eur(e.miete.soll_monat) + ' im Monat' + (e.miete.soll_ab ? ' ab ' + e.miete.soll_ab : '') + (e.miete.potenzial_stand ? ' (gespeicherter Stand vom ' + datumDe(e.miete.potenzial_stand) + ')' : '') : 'nicht hinterlegt'],   /* v6100 · E4 Text */
        ['Zulässige Miete heute', e.zulaessige_miete && e.zulaessige_miete.eur_monat != null ? eur(e.zulaessige_miete.eur_monat) + ' im Monat (' + z2(e.zulaessige_miete.eur_qm) + ' €/m²)' : 'mit mietspiegel bzw. miettabelle ermitteln'],
        ['Zielbild-Miete', e.miete.zielbild_monat != null ? eur(e.miete.zielbild_monat) + ' im Monat' : 'nicht hinterlegt'],
        ...(e.miete.hochrechnung ? [['Hinweis zu Soll und Zielbild', e.miete.hochrechnung]] : []),   /* v6450 */
        ['Ortsübliche Vergleichsmiete', e.miete.vergleichsmiete_je_m2 != null ? z2(e.miete.vergleichsmiete_je_m2) + ' €/m² (' + e.miete.vergleichsmiete_quelle + ')' : 'nicht ermittelt'],
        ['Angebotsmiete (Markt)', e.miete.angebotsmiete_je_m2 != null ? z2(e.miete.angebotsmiete_je_m2) + ' €/m²' : 'nicht hinterlegt']]) + '\n\n'
      + _tab(['Kennzahl', 'Wert'], [['Bruttorendite', w(kz.bruttorendite_pct, pct)], ['Nettorendite', w(kz.nettorendite_pct, pct)],
        ['Cashflow vor Steuer', w(kz.cashflow_vor_steuer_jahr, eur) + ' im Jahr'], ['Cashflow nach Steuer', w(kz.cashflow_nach_steuer_jahr, eur) + ' im Jahr'],
        ['DSCR', w(kz.dscr, z2)], ['LTV', w(kz.ltv_pct, pct)], ['Darlehen', eur(e.finanzierung.darlehen)],
        ['Restschuld Ende Zinsbindung', e.finanzierung.restschuld_bindungsende != null ? eur(e.finanzierung.restschuld_bindungsende) + (e.finanzierung.bindung_ende ? ' (' + e.finanzierung.bindung_ende + ')' : '') : 'nicht hinterlegt']]) + '\n\n'
      + _gesamtMd(e.gesamtbewertung)
      + _scoreMd(e.scores) + '\n\n'
      + _lageMd(e.lage_abgleich) + _steuerMd(e.steuer)
      + (e.marktberichte ? require('./marktbericht').listeMd(e.marktberichte) + '\n\n' : '')
      + (e.chancen.length && !_pilotInGesamt(e) ? '**Chancen**' + (e.chancen_risiken_quelle ? ' (' + e.chancen_risiken_quelle + ')' : '') + '\n' + e.chancen.map((c) => '- ' + (typeof c === 'string' ? c : JSON.stringify(c))).join('\n') + '\n\n' : '')
      + (e.risiken.length && !_pilotInGesamt(e) ? '**Risiken**\n' + e.risiken.map((c) => '- ' + (typeof c === 'string' ? c : JSON.stringify(c))).join('\n') + '\n\n' : '')
      + '**Dokumente:** ' + e.dokumente.anzahl + ' in der Ablage' + (e.dokumente.ordner.length ? ' (' + e.dokumente.ordner.map((x) => x.ordner + ' ' + x.anzahl).join(', ') + ')' : '')
      + ', ' + e.dokumente.ausgewertet + ' ausgewertet\n\n[In DealPilot öffnen](' + e.link + ')';
  }
  if (e.art === 'vergleich') {
    const kopf = ['Kennzahl'].concat(e.objekte.map((o) => o.objektnummer || o.adresse));
    const zeile = (name, f) => [name].concat(e.objekte.map(f));
    return '## Objektvergleich\n\n' + _tab(kopf, [zeile('Adresse', (o) => o.adresse), zeile('Objektart', (o) => o.objektart || ''), zeile('Status', (o) => o.status_text || ''),
      zeile('Kaufpreis', (o) => eur(o.kaufpreis)), zeile('€/m²', (o) => eur(o.kaufpreis_je_m2)), zeile('Ist-Miete im Monat', (o) => eur(o.ist_miete_monat)),
      zeile('Bruttorendite', (o) => pct(o.bruttorendite_pct)), zeile('Nettorendite', (o) => pct(o.nettorendite_pct)),
      zeile('Cashflow vor Steuer im Jahr', (o) => eur(o.cashflow_vor_steuer_jahr)), zeile('DSCR', (o) => z2(o.dscr)), zeile('LTV', (o) => pct(o.ltv_pct)),
      ].concat(e.score_anzeige === 'investor'
        ? [zeile('Investor Deal Score', (o) => _st(o.investor_deal_score, o.investor_stufe)), zeile('Investment-Score', (o) => (o.investment_score == null ? '' : o.investment_score)),
          zeile('Finanzierungs-Score', (o) => (o.finanzierungs_score == null ? '' : o.finanzierungs_score))]
        : e.score_anzeige === 'gemischt' ? [zeile('Score', (o) => (o.score_anzeige === 'investor' ? 'Investor Deal Score ' + _st(o.investor_deal_score, o.investor_stufe) : 'DealPilot-Score ' + _st(o.dealscore, o.dealscore_stufe)))]
        : [zeile('DealPilot-Score', (o) => _st(o.dealscore, o.dealscore_stufe))]));
  }
  if (e.art === 'score') return '## Bewertung ' + e.adresse + '\n\n' + _scoreMd(e) + '\n\n[Tab Bewertung öffnen](' + e.link + ')';
  if (e.art === 'steuerverlauf' || e.art === 'cockpit' || e.art === 'jahresabschluss') return require('./jahr').markdown(e);
  if (e.art === 'jahresabgleich') return require('./jahresabgleich').markdown(e);
  if (e.art === 'hochladen') return '## Unterlagen hochladen\n\n' + (e.im_fenster ? 'Die Dateien lassen sich direkt in der DealPilot-Ansicht im Chat wählen. Ohne Ansicht: ' : '')
    + '[Hochlade-Seite öffnen](' + e.link + ') (gilt bis ' + String(e.gueltig_bis || '').slice(11, 16) + ' Uhr UTC, einmal nutzbar).\n\n' + (e.erlaubt || '') + '\n\n' + (e.ablage || '');
  if (e.art === 'quickcheck' && (e.version === 'v6090' || e.rueckfrage)) return QC.markdown(e);   /* v6090 */
  if (e.art === 'quickcheck') {
    const w = e.wirtschaftlichkeit, f = e.finanzierung, c = e.cashflow;
    return '## Quick-Check\n\n' + _tab(['Wirtschaftlichkeit', 'Wert'], [['Kaufpreis', eur(w.kaufpreis)], ['Kaufnebenkosten', eur(w.nebenkosten) + (w.nebenkosten_vollstaendig ? '' : ' (unvollständig)')],
      ['Gesamtinvestition', eur(w.gesamtinvestition)], ['Jahreskaltmiete', eur(w.jahreskaltmiete)], ['Faktor', z2(w.faktor)],
      ['Bruttorendite', pct(e.rendite.bruttorendite_pct)], ['Nettorendite', pct(e.rendite.nettorendite_pct)],
      ['Cashflow vor Steuer', eur(c.vor_steuer_monat) + ' im Monat'], ['Darlehen', eur(f.darlehen)], ['Eigenkapital', eur(f.eigenkapital)],
      ['Kapitaldienst', eur(f.kapitaldienst_jahr) + ' im Jahr'], ['DSCR', z2(f.dscr)], ['LTV', pct(f.ltv_pct)],
      ['Nicht umlagefähige Kosten', eur(e.laufende_kosten.nicht_umlagefaehig_jahr) + ' im Jahr']]) + '\n\n'
      + '**Score:** ' + (e.score.punkte == null ? 'nicht gerechnet, es fehlt ' + (e.score.fehlt || []).join(', ') : Math.round(e.score.punkte) + ' ' + (e.score.stufe ? e.score.stufe.wort : '')) + '\n\n'
      + (e.score.teilscores.length ? _tab(['Teilscore', 'Punkte', 'Gewicht'], e.score.teilscores.map((x) => [x.name, x.punkte == null ? 'entfällt' : String(x.punkte).replace('.', ','), x.gewicht + ' %'])) + '\n\n' : '')
      + (e.empfehlung.urteil ? '**Empfehlung:** ' + e.empfehlung.urteil + '. ' + (e.empfehlung.text || '') + (e.empfehlung.zielpreis ? ' Zielpreis ' + eur(e.empfehlung.zielpreis) + '.' : '') + '\n\n' : '')
      + (e.chancen_risiken.length ? '**Einschätzung**\n' + e.chancen_risiken.map((x) => '- ' + x).join('\n') + '\n\n' : '')
      + (e.annahmen.length ? '**Annahmen**\n' + e.annahmen.map((x) => '- ' + x).join('\n') : '');
  }
  return e.hinweis || '';
}

/** Antwort für tools/call: Markdown + JSON als Text, structuredContent, Foto nur in _meta (für die Ansicht). */
/* v6150 · Zusätze der Nachbereitung (services/mcp/steuerung.js) auch im Text-Rückfall: Aus Unterlagen übernommen, Einstellung Marktpreisindikation */
function zusatzMd(e) {
  if (!e || e.ok === false) return '';
  let t = '';
  const u = e.aus_unterlagen;
  if (u && Array.isArray(u.felder) && u.felder.length) {
    t += '\n\n**Aus Unterlagen übernommen** (' + u.anzahl + ')\n\n' + _tab(['Feld', 'Wert', 'Quelle', 'Datum'], u.felder.slice(0, 40).map((f) => [f.wort || f.feld, f.wert == null ? '' : String(f.wert),
      f.datei ? f.datei + (f.seite ? ', Seite ' + f.seite : '') : (f.quelle || f.weg || ''), f.datum ? datumDe(f.datum) : '']));
    if (u.einheiten) t += '\n\nMieterliste: ' + u.einheiten.anzahl + ' Einheiten, ' + u.einheiten.mit_miete + ' mit Miete, ' + u.einheiten.mit_mietvertrag + ' mit Mietvertragsdaten.';
  }
  if (e.marktpreisindikation && e.art === 'quickcheck' && e.marktpreisindikation.hinweis) t += '\n\n**Marktpreisindikation:** ' + e.marktpreisindikation.hinweis;
  if (e.einstellung_mpi && e.einstellung_mpi.frage) t += '\n\n**Frage an den Nutzer:** ' + e.einstellung_mpi.frage;
  return t;
}

function antwort(name, erg, ctx) {
  const e = erg && typeof erg === 'object' ? erg : { ok: false, art: 'aktion', hinweis: String(erg) };
  if (!e.art) e.art = 'aktion';
  if (typeof e.ok !== 'boolean') e.ok = e.ok !== false && !e.fehler;
  let json;
  try { json = JSON.stringify(e); } catch (x) { json = '{}'; }
  if (json.length > 60000) json = json.slice(0, 60000) + ' … (gekürzt)';
  const res = { content: [{ type: 'text', text: markdown(e) + zusatzMd(e) }, { type: 'text', text: json }], structuredContent: e, isError: false };
  const foto = ctx && ctx.uiMeta && ctx.uiMeta.foto;
  if (foto && MIT_ANSICHT[name]) res._meta = { 'dealpilot/foto': foto };
  /* v6030 · Hochladen im Chat-Fenster: Adresse und Schlüssel NUR in _meta (Ansicht), nie im Text oder structuredContent */
  const hoch = ctx && ctx.uiMeta && ctx.uiMeta.hochladen;
  if (hoch && (ANSICHT_FUER[name] || MIT_ANSICHT[name])) res._meta = Object.assign({}, res._meta || {}, { 'dealpilot/hochladen': hoch });
  /* v7220 · Kartenbild der Lage (data:-URI) nur in _meta für die Ansicht, nie im Text oder in structuredContent */
  const karte = ctx && ctx.uiMeta && ctx.uiMeta.karte;
  if (karte && ANSICHT_FUER[name] && /^data:image\/(jpeg|png|webp);base64,/.test(karte)) res._meta = Object.assign({}, res._meta || {}, { 'dealpilot/karte': karte });
  /* v7280 · Hausbild (Objektfoto, Foto aus den Unterlagen, Exposé) statt Karte, ebenfalls nur in _meta */
  const hausbild = ctx && ctx.uiMeta && ctx.uiMeta.hausbild;
  if (hausbild && ANSICHT_FUER[name] && /^data:image\/(jpeg|png|webp);base64,/.test(hausbild)) res._meta = Object.assign({}, res._meta || {}, { 'dealpilot/hausbild': hausbild });
  return res;
}

module.exports = { stufeZu, _investorPlan, _zeile, gesamtbewertung, HOCH_URI, ANSICHT_FUER, mitAnsicht, zweiTeile, _setzePlanLeser, _setzeProfilLeser, objekt_steckbrief, WERKZEUGE, RESSOURCEN, UI_URI, UI_MIME, istVisuell, listeErgaenzen, ressourceLesen, antwort, markdown, uiHtml, deepLink, ds2Kategorien, scoreBlock, _qcFelder };
