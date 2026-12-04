'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/jahr.js — v6030 · DealPilot für Claude: Steuerverlauf, Objekt-Cockpit, Jahresabschluss
 *
 * Marcel 04.12.2026: „wäre gut, wenn wir die Grafiken aus Steuer und aus dem Objekt-Cockpit auch anzeigen lassen können,
 * dass wir über den MCP eine Art Jahreszusammenfassung oder den Prozess für einen Jahresabschluss anstoßen können, wo wir
 * auch die Unterlagen hochladen, die gewollt sind.“
 *
 * KEINE EIGENE RECHNUNG. Gelesen wird, was die App gespeichert hat:
 *   steuer_verlauf   tax_records je Jahr (storage.js schreibt beim Speichern die ganze Timeline aus tax.js _computeYearTotal,
 *                    dieselbe Quelle wie steuer-verlauf.js): Einnahmen, Werbungskosten je Posten, AfA, Ergebnis V+V, refund.
 *                    Die Gruppen sind Summen der gespeicherten Posten (dieselben Posten wie die Summe in tax.js), die
 *                    Werbungskosten gesamt sind Einnahmen minus Ergebnis (gespeichert), ein Rest steht als „weitere Angaben
 *                    der Anlage V“ da. Wendepunkt wie steuer-verlauf.js v2946 (ab hier dauerhaft positiv).
 *                    NICHT dabei: Cashflow nach Steuern je Jahr (State.cfRows, nur im Browser, calc.js projectAll).
 *   objekt_cockpit   Kopf und Score wie objekt_steckbrief (visuell.scoreBlock), Jahre Plan gegen Ist wie jahresbuch.js
 *                    (Plan = _ankauf.plan beim Ankauf eingefroren, Ist = _jahre nkm_j bzw. nkm_j_vivi, rs_ist), Soll/Ist
 *                    (soll_ist_lesen), Mietentwicklung je Stufe (_potenzial), Restschuld und Zinsbindung (_kpis_rs_bindung),
 *                    Hausgeld im Plan (hg_ul, hg_nul) und Hausgeld-Unterlagen je Jahr, offene Punkte (portfolio_todos).
 *                    NICHT dabei: die heutige Projektion je Jahr (nur im Browser) und die Ist-Miete aus der Projektion.
 *   jahresabschluss  je Bestandsobjekt die fünf Schritte des Assistenten (jahresabschluss.js: Miete, Wert, Haus & Belege,
 *                    Steuer, Festschreiben), die Steuer-Checkliste (mcpWerkzeuge.checklistePunkte, v5930), die Zeile des
 *                    Steuerverlaufs und des Jahresbuchs, die fehlenden Unterlagen und je Objekt den Weg zum Hochladen
 *                    (unterlagen_hochladen mit id und jahr).
 *   jahresabschluss_festschreiben  schreibt _jahre[jahr].fest und fest_protokoll bzw. steuer_status wie jahresbuch.js
 *                    festSetzen/statusSetzen, nur für vergangene Jahre, nur mit der Einmal-Bestätigung (mcp/bestaetigung.js).
 * ═══════════════════════════════════════════════════════════════════════════ */
const { query } = require('../../db/pool');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const V = () => require('./visuell');
const W = () => require('../mcpWerkzeuge');
const dialog = () => require('../telegramDialogService');

function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim();
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
function json(v) { if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } } return v || null; }
function adresse(d) { return [d.str, d.hnr].filter(Boolean).join(' ') + (d.plz || d.ort ? ', ' + [d.plz, d.ort].filter(Boolean).join(' ') : ''); }
const wahr = (x) => x === true || x === 'true';
const heuteJahr = () => new Date().getFullYear();

async function objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await query('SELECT id, name, seq_no, created_at, updated_at, data, version FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  const z = r.rows[0];
  z.data = json(z.data) || {};
  return z;
}
async function bestand(userId, jahr) {
  const r = await query('SELECT id, name, seq_no, created_at, updated_at, data, version FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no NULLS LAST, created_at', [userId]);
  return r.rows.map((z) => Object.assign(z, { data: json(z.data) || {} }))
    .filter((z) => wahr(z.data._deal_won) && !wahr(z.data._deal_lost) && !(Number(String(z.data.kaufdat || '').slice(0, 4)) > jahr));
}
function kopf(z) {
  let k = {};
  try { k = dialog().objektSteckbrief(z); } catch (e) { k = {}; }
  return { id: z.id, bezeichnung: z.name || adresse(z.data), adresse: adresse(z.data), objektnummer: k.objektnummer || z.seq_no || null, status_text: k.status_text || null };
}
const link = (basis, id, reiter) => V().deepLink(basis, id, reiter);

/* ══ STEUERVERLAUF ═══════════════════════════════════════════════════════ */
/* Gruppen aus den gespeicherten Posten, dieselben Posten wie die Summe der Werbungskosten in tax.js _computeYearTotal */
const WK_GRUPPEN = [
  ['finanzierung', 'Finanzierungskosten', ['schuldzinsen', 'kontofuehrung', 'bereitstellung', 'notar_grundschuld', 'vermittlung', 'finanz_sonst']],
  ['afa', 'AfA', ['afa', 'sonst_bewegl_wg']],
  ['bewirtschaftung', 'Bewirtschaftung und Nebenkosten', ['nk_umlf', 'nk_n_umlf', 'betr_sonst']],
  ['erhaltung', 'Erhaltung', ['erhaltungsaufwand', 'anschaffungsnah']],
  ['verwaltung', 'Verwaltung und Beratung', ['hausverwaltung', 'steuerber', 'porto', 'verw_sonst']],
  ['sonstige', 'Fahrten und Sonstiges', ['fahrtkosten', 'verpflegung', 'hotel', 'inserat', 'gericht', 'telefon', 'sonst_kosten']]
];
const SPALTEN = ['year', 'einnahmen_vv', 'einnahmen_km', 'einnahmen_nk', 'immo_result', 'refund', 'tax_delta', 'marginal_tax_rate', 'afa_linear', 'afa_sonder_7b']
  .concat([].concat.apply([], WK_GRUPPEN.map((g) => g[2])));

function verlaufZeile(t, jb) {
  const n = (k) => zahl(t[k]) || 0;
  const ein = zahl(t.einnahmen_vv);
  const erg = zahl(t.immo_result);
  const gruppen = {};
  let summe = 0;
  WK_GRUPPEN.forEach(([k, , felder]) => { const v = r2(felder.reduce((s, f) => s + n(f), 0)); gruppen[k] = v; summe += v; });
  const wk = ein != null && erg != null ? r2(ein - erg) : r2(summe);
  const rest = r2(wk - summe);
  if (rest && Math.abs(rest) >= 1) gruppen.anlage_v_weitere = rest;
  return { jahr: Number(t.year), einnahmen: r2(ein), einnahmen_kaltmiete: r2(zahl(t.einnahmen_km)), einnahmen_umlagen: r2(zahl(t.einnahmen_nk)),
    werbungskosten: wk, gruppen: gruppen, afa: r2(n('afa')), afa_sonder_7b: zahl(t.afa_sonder_7b) ? r2(zahl(t.afa_sonder_7b)) : undefined,
    ergebnis_vv: r2(erg), steuerwirkung: r2(zahl(t.refund)), grenzsteuersatz_pct: zahl(t.marginal_tax_rate) != null ? r2(zahl(t.marginal_tax_rate) * 100) : null,
    stand: (jb && jb.steuer_status) || 'geplant', festgeschrieben: !!(jb && jb.fest && jb.fest.steuer) };
}
/** steuer-verlauf.js v2946: Wendepunkt = erstes Jahr, ab dem das Ergebnis DAUERHAFT positiv ist, nach Verlustjahren. */
function wendepunkt(R) {
  for (let i = 1; i < R.length; i++) {
    if (R.slice(i).every((r) => r.ergebnis_vv > 0) && R.slice(0, i).some((r) => r.ergebnis_vv < 0)) return R[i].jahr;
  }
  return null;
}
function ereignisse(d, R) {
  const ev = [], kj = parseInt(String(d.kaufdat || '').slice(0, 4), 10), bind = parseInt(String(d.d1_bindj || '').replace(',', '.'), 10);
  if (kj > 1900 && bind > 0) ev.push({ jahr: kj + bind, text: 'Zinsbindung endet' });
  const kd = String(d.kaufdat || '').slice(0, 10), halter = String(d.halter || 'privat');
  if (kj > 1900 && /^\d{4}-\d{2}-\d{2}$/.test(kd) && (halter === 'privat' || halter === '')) {
    const fr = new Date(Date.UTC(kj + 10, +kd.slice(5, 7) - 1, +kd.slice(8, 10) + 1));
    ev.push({ jahr: fr.getUTCFullYear(), text: 'Verkauf steuerfrei ab ' + ('0' + fr.getUTCDate()).slice(-2) + '.' + ('0' + (fr.getUTCMonth() + 1)).slice(-2) + '.' + fr.getUTCFullYear() + ' (§ 23 EStG)' });
  }
  return ev.filter((e) => R.some((r) => r.jahr === e.jahr));
}
async function verlaufDaten(userId, z, von, bis) {
  const r = await query('SELECT ' + SPALTEN.map((s) => 't.' + s).join(', ') + ' FROM tax_records t JOIN objects o ON o.id = t.object_id '
    + 'WHERE t.object_id = $1 AND o.user_id = $2 ORDER BY t.year', [z.id, userId]);
  const jb = json(z.data._jahre) || {};
  let R = r.rows.map((t) => verlaufZeile(t, jb[String(t.year)]));
  if (von) R = R.filter((x) => x.jahr >= von);
  if (bis) R = R.filter((x) => x.jahr <= bis);
  return R;
}
async function steuer_verlauf(ctx, a) {
  a = a || {};
  const z = await objekt(ctx.userId, a.id);
  if (!z) return { ok: false, art: 'steuerverlauf', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(z.id);
  const R = await verlaufDaten(ctx.userId, z, a.von || null, a.bis || null);
  const k = kopf(z);
  if (!R.length) return Object.assign({ ok: false, art: 'steuerverlauf' }, k, { leer: true, link: link(ctx.basis, z.id, 'steuer'),
    hinweis: 'Für dieses Objekt ist noch kein Steuerverlauf gespeichert. Er entsteht, wenn das Objekt in DealPilot mit dem Reiter Steuer gespeichert wird.' });
  const s = (f) => r2(R.reduce((x, r) => x + (r[f] || 0), 0));
  const verlust = R.filter((r) => r.ergebnis_vv < 0);
  return Object.assign({ ok: true, art: 'steuerverlauf' }, k, {
    jahre: R, anzahl_jahre: R.length,
    summen: { einnahmen: s('einnahmen'), werbungskosten: s('werbungskosten'), ergebnis_vv: s('ergebnis_vv'), steuerwirkung: s('steuerwirkung') },
    verlustjahre: verlust.length, verlust_summe: r2(verlust.reduce((x, r) => x + r.ergebnis_vv, 0)),
    wendepunkt: wendepunkt(R), ereignisse: ereignisse(z.data, R),
    gruppen_namen: Object.fromEntries(WK_GRUPPEN.map((g) => [g[0], g[1]]).concat([['anlage_v_weitere', 'Weitere Angaben der Anlage V']])),
    nicht_enthalten: ['Cashflow nach Steuern je Jahr: rechnet nur die App im Browser (Projektion), er ist nicht gespeichert.'],
    link: link(ctx.basis, z.id, 'steuer'),
    hinweis: 'Steuerverlauf aus den in DealPilot gespeicherten Jahreswerten (Anlage V je Jahr). steuerwirkung positiv = Erstattung, negativ = Nachzahlung. '
      + 'Wendepunkt = ab diesem Jahr dauerhaft Gewinn aus V+V. Zahlen unverändert nennen, nichts schätzen. Keine Steuerberatung.' });
}

/* ══ OBJEKT-COCKPIT ══════════════════════════════════════════════════════ */
function planGegenIst(d) {
  const ak = d._ankauf && typeof d._ankauf === 'object' ? d._ankauf : null;
  const plan = ak && Array.isArray(ak.plan) ? ak.plan : [];
  const jb = json(d._jahre) || {};
  const kj = parseInt(String(d.kaufdat || '').slice(0, 4), 10);
  const jahre = new Set();
  plan.forEach((p) => { if (p && p.cal && p.cal <= heuteJahr()) jahre.add(Number(p.cal)); });
  Object.keys(jb).forEach((j) => { if (/^\d{4}$/.test(j)) jahre.add(Number(j)); });
  return Array.from(jahre).filter((j) => !(kj > 1900) || j >= kj).sort((x, y) => x - y).map((j) => {
    const p = plan.find((x) => x && Number(x.cal) === j) || {}, ist = jb[String(j)] || {};
    const eigen = zahl(ist.nkm_j), vivi = zahl(ist.nkm_j_vivi);
    const mIst = eigen != null ? eigen : vivi;
    const mPlan = zahl(p.nkm_y), rsPlan = zahl(p.rs), rsIst = zahl(ist.rs_ist);
    const fest = ist.fest && typeof ist.fest === 'object' ? Object.keys(ist.fest).filter((k) => ist.fest[k]) : [];
    return { jahr: j, miete_plan: r2(mPlan), miete_ist: r2(mIst), miete_quelle: eigen != null ? 'eingetragen' : (vivi != null ? 'ViVi' : null),
      miete_abweichung: mPlan != null && mIst != null ? r2(mIst - mPlan) : null, cashflow_plan: r2(zahl(p.cfop_y)),
      restschuld_plan: r2(rsPlan), restschuld_ist: r2(rsIst), restschuld_abweichung: rsPlan != null && rsIst != null ? r2(rsIst - rsPlan) : null,
      leer_monate: zahl(ist.leer_monate), steuerstand: ist.steuer_status || 'geplant', festgeschrieben: fest };
  });
}
function hausgeld(d) {
  const ul = zahl(d.hg_ul), nul = zahl(d.hg_nul);
  const aus = json(d._dok_auswertung) || {};
  const doks = (Array.isArray(aus.dokumente) ? aus.dokumente : []).filter((x) => x && !x.entfernt && x.typ === 'hausgeld');
  const jahrVon = (x) => (typeof x.jahr === 'number' ? x.jahr : (/((?:19|20)\d\d)/.exec(String(x.datum || '')) || [])[1] ? Number(/((?:19|20)\d\d)/.exec(String(x.datum || ''))[1]) : null);
  if (ul == null && nul == null && !doks.length) return null;
  return { plan_monat: { umlagefaehig: ul, nicht_umlagefaehig: nul, gesamt: ul != null || nul != null ? r2((ul || 0) + (nul || 0)) : null },
    plan_jahr: ul != null || nul != null ? r2(((ul || 0) + (nul || 0)) * 12) : null,
    unterlagen: doks.map((x) => ({ jahr: jahrVon(x), art: /abrechnung/i.test(String(x.art || '')) ? 'Jahresabrechnung' : /wirtschaftsplan/i.test(String(x.art || '')) ? 'Wirtschaftsplan' : (x.art || 'Hausgeld') }))
      .sort((p, q) => (q.jahr || 0) - (p.jahr || 0)).slice(0, 10),
    hinweis: 'Plan = Hausgeld am Objekt. Den Ist-Betrag führt die Jahresabrechnung der Verwaltung (Reiter Haus & Unterlagen).' };
}
async function objekt_cockpit(ctx, a) {
  a = a || {};
  const sb = await V().objekt_steckbrief(ctx, { id: a.id });
  if (!sb || !sb.ok) return Object.assign({}, sb || {}, { art: 'cockpit' });
  const z = await objekt(ctx.userId, sb.id);
  const d = z.data;
  const bot = require('../agentWerkzeuge');
  let si = null, todos = null;
  try { si = await bot.finde('soll_ist_lesen').fn(ctx, { id: z.id }); } catch (e) { si = null; }
  try { const t = await bot.finde('portfolio_todos').fn(ctx, { id: z.id }); todos = t && t.objekte && t.objekte[0] ? t.objekte[0].todos : null; } catch (e) { todos = null; }
  let sv = [];
  try { sv = await verlaufDaten(ctx.userId, z, null, null); } catch (e) { sv = []; }
  const jahre = planGegenIst(d);
  const gewonnen = wahr(d._deal_won) && !wahr(d._deal_lost);
  return {
    ok: true, art: 'cockpit', id: z.id, im_bestand: gewonnen,
    objekt: sb.objekt, kauf: sb.kauf, miete: sb.miete, kennzahlen: sb.kennzahlen, finanzierung: Object.assign({}, sb.finanzierung, { bindung_jahre: zahl(d.d1_bindj) }),
    scores: sb.scores, verlauf: sb.verlauf,
    jahre: jahre, plan_vorhanden: !!(d._ankauf && Array.isArray(d._ankauf.plan) && d._ankauf.plan.length),
    soll_ist: si && si.ankauf_stand ? { stichtag: si.stichtag, zeilen: si.zeilen, besser: si.besser, schlechter: si.schlechter } : null,
    soll_ist_hinweis: si && !si.ankauf_stand ? si.so_sagen : undefined,
    hausgeld: hausgeld(d),
    steuer: sv.length ? sv.slice(-6) : null,
    offene_punkte: Array.isArray(todos) ? todos.slice(0, 12).map((t) => ({ art: t.art, was: t.was, faellig: t.faellig || undefined })) : [],
    dokumente: sb.dokumente,
    nicht_enthalten: ['Heutige Projektion je Jahr (Cashflow, Restschuld, Vermögen): rechnet nur die App im Browser.',
      'Ist-Miete eines Jahres ohne Eintrag: die App zeigt dort die Projektion, hier bleibt das Feld leer.'],
    link: link(ctx.basis, z.id, 'pilot'),
    hinweis: (gewonnen ? '' : 'Das Objekt ist nicht im Bestand, das Cockpit der App gibt es erst ab „Gewonnen“. ')
      + 'Objekt-Cockpit aus den gespeicherten Werten: Plan (beim Ankauf eingefroren) gegen Ist je Jahr, Soll/Ist der Kennzahlen, Mietentwicklung, '
      + 'Restschuld und Zinsbindung, Hausgeld, Steuer je Jahr, offene Punkte. Zahlen unverändert nennen, nichts schätzen.'
  };
}

/* ══ JAHRESABSCHLUSS ═════════════════════════════════════════════════════ */
/* Unterlage je Checklisten-Punkt, wenn dort etwas fehlt (Wortlaut für den Nutzer) */
const UNTERLAGE = {
  'Schuldzinsen': 'Zinsbescheinigung der Bank',
  'Erhaltungsaufwand und Belege': 'Rechnungen des Jahres (Reparaturen, Verwaltung, Kontoführung …)',
  'Hausgeldabrechnung': 'Hausgeld-Jahresabrechnung der Verwaltung',
  'Nebenkosten des Hauses': 'Rechnungen für Wasser, Müll, Strom, Heizung',
  'Grundsteuer': 'Grundsteuerbescheid',
  'Versicherung': 'Rechnung der Gebäude- bzw. Haftpflichtversicherung'
};
const SCHRITTE = [['miete', 'Miete'], ['wert', 'Wert'], ['haus', 'Haus & Belege'], ['steuer', 'Steuer'], ['fest', 'Festschreiben']];
function schritte(c, jb, jahr) {
  const fest = jb.fest && typeof jb.fest === 'object' ? jb.fest : {};
  const p = (name) => c.punkte.find((x) => x.punkt === name || x.punkt.indexOf(name) === 0);
  const ok = (x) => x && (x.stand === 'erledigt' || x.stand === 'nicht_noetig');
  const haus = ['Erhaltungsaufwand und Belege', 'Hausgeldabrechnung', 'Nebenkosten des Hauses', 'Grundsteuer', 'Versicherung'].map(p).filter(Boolean);
  const st = jb.steuer_status || 'geplant';
  const r = {
    miete: fest.miete ? 'festgeschrieben' : (ok(p('Mieteinnahmen')) ? 'erledigt' : 'offen'),
    wert: fest.wert ? 'festgeschrieben' : 'in_der_app',
    haus: fest.haus ? 'festgeschrieben' : (haus.length && haus.every(ok) ? 'erledigt' : (haus.some(ok) ? 'teilweise' : 'offen')),
    steuer: fest.steuer ? 'festgeschrieben' : (st === 'bescheid' ? 'erledigt' : (st === 'erklaert' ? 'teilweise' : 'offen'))
  };
  const n = ['miete', 'haus', 'steuer', 'wert'].filter((k) => fest[k]).length;
  r.fest = n === 4 ? 'festgeschrieben' : (jahr >= heuteJahr() ? 'erst_nach_jahresende' : 'offen');
  return SCHRITTE.map(([k, w]) => ({ schritt: k, name: w, stand: r[k] }));
}
async function jahresabschluss(ctx, a) {
  a = a || {};
  const heute = heuteJahr();
  const jahr = a.jahr != null ? Math.round(Number(a.jahr)) : heute - 1;
  if (!(jahr >= 2000 && jahr <= heute)) return { ok: false, art: 'jahresabschluss', hinweis: 'jahr zwischen 2000 und ' + heute + ' angeben.' };
  let objekte;
  if (a.id) {
    const z = await objekt(ctx.userId, a.id);
    if (!z) return { ok: false, art: 'jahresabschluss', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
    ctx.merkeObjekt(z.id);
    objekte = [z];
  } else objekte = await bestand(ctx.userId, jahr);
  /* dieselbe Checkliste wie steuer_checkliste (v5930), Bestand wie dort */
  const cl = await W().finde('steuer_checkliste').fn(Object.assign({}, ctx, { merkeObjekt: () => {} }), a.id ? { jahr: jahr, id: a.id } : { jahr: jahr });
  if (!cl || !cl.ok) return Object.assign({ art: 'jahresabschluss' }, cl || { ok: false });
  if (!cl.anzahl) return { ok: true, art: 'jahresabschluss', jahr: jahr, anzahl: 0, objekte: [], hinweis: cl.hinweis };
  const liste = [];
  for (const c of cl.objekte) {
    const z = objekte.find((o) => String(o.id) === String(c.id)) || await objekt(ctx.userId, c.id);
    if (!z) continue;
    const jb = (json(z.data._jahre) || {})[String(jahr)] || {};
    let sv = null;
    try { sv = (await verlaufDaten(ctx.userId, z, jahr, jahr))[0] || null; } catch (e) { sv = null; }
    const pi = planGegenIst(z.data).find((x) => x.jahr === jahr) || null;
    const fehlt = c.punkte.filter((p) => (p.stand === 'fehlt' || p.stand === 'teilweise' || p.stand === 'laufend') && UNTERLAGE[p.punkt])
      .map((p) => ({ unterlage: UNTERLAGE[p.punkt], fuer: p.punkt, stand: p.stand }));
    liste.push(Object.assign(kopf(z), {
      ampel: c.ampel, fehlt_anzahl: c.fehlt, teilweise_anzahl: c.teilweise,
      schritte: schritte(c, jb, jahr),
      checkliste: c.punkte,
      steuer: sv, jahresbuch: pi,
      unterlagen_fehlen: fehlt,
      hochladen: { werkzeug: 'unterlagen_hochladen', argumente: { id: z.id, jahr: jahr } },
      festschreiben: jahr < heute ? { werkzeug: 'jahresabschluss_festschreiben', argumente: { id: z.id, jahr: jahr } } : undefined,
      link: link(ctx.basis, z.id, 'pilot')
    }));
  }
  const sum = (f) => r2(liste.reduce((s, o) => s + ((o.steuer && o.steuer[f]) || 0), 0));
  return {
    ok: true, art: 'jahresabschluss', jahr: jahr, laufendes_jahr: jahr >= heute || undefined, anzahl: liste.length,
    ampeln: cl.ampeln,
    summe: { einnahmen: sum('einnahmen'), werbungskosten: sum('werbungskosten'), ergebnis_vv: sum('ergebnis_vv'), steuerwirkung: sum('steuerwirkung'),
      objekte_mit_steuerwerten: liste.filter((o) => o.steuer).length },
    objekte: liste.slice(0, 40),
    hinweis: 'Jahresabschluss ' + jahr + ' wie der Assistent in DealPilot („' + jahr + ' fertig machen“: Miete, Wert, Haus & Belege, Steuer, Festschreiben). '
      + 'Je Objekt zuerst unterlagen_fehlen nennen und anbieten, sie hochzuladen: unterlagen_hochladen mit den argumenten aus hochladen (nach dem Ja des Nutzers). '
      + 'Den Wert eines Jahres setzt der Nutzer in der App. Festschreiben nur mit jahresabschluss_festschreiben und nach seinem Ja, nur für vergangene Jahre. '
      + 'Beträge unverändert, nichts schätzen, keine Steuerberatung.'
  };
}

/* ── jahresabschluss_festschreiben (schreiben) ───────────────────────── */
const FEST = ['miete', 'steuer', 'wert', 'haus'];
const STATUS = { geplant: 'geplant', erklaert: 'erklärt', bescheid: 'Bescheid' };
async function jahresabschluss_festschreiben(ctx, a) {
  a = a || {};
  const heute = heuteJahr();
  const jahr = Math.round(Number(a.jahr));
  if (!(jahr >= 1990 && jahr < heute)) return { ok: false, hinweis: 'Festschreiben geht nur für vergangene Jahre (wie in DealPilot).' };
  const z = await objekt(ctx.userId, a.id);
  if (!z) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(z.id);
  const ks = Array.isArray(a.schritte) && a.schritte.length ? a.schritte : (a.steuerstand ? [] : FEST);
  if (ks.some((k) => FEST.indexOf(k) < 0)) return { ok: false, hinweis: 'schritte sind miete, steuer, wert und haus.' };
  if (a.steuerstand != null && !STATUS[a.steuerstand]) return { ok: false, hinweis: 'steuerstand ist geplant, erklaert oder bescheid.' };
  const jbAlle = json(z.data._jahre) || {};
  const jb = jbAlle[String(jahr)] || {};
  const alt = jb.fest && typeof jb.fest === 'object' ? jb.fest : {};
  const neuFest = ks.filter((k) => !alt[k]);
  const stAlt = jb.steuer_status || 'geplant';
  const stNeu = a.steuerstand && a.steuerstand !== stAlt ? a.steuerstand : null;
  if (stNeu && alt.steuer) return { ok: false, hinweis: 'Steuer ' + jahr + ' ist festgeschrieben. Den Stand ändert nur, wer sie in DealPilot im Jahresabgleich freigibt.' };
  if (!neuFest.length && !stNeu) return { ok: false, hinweis: 'Nichts zu tun: ' + (ks.length ? 'die genannten Schritte sind schon festgeschrieben.' : 'der Steuerstand ist schon so gesetzt.') };
  const k = kopf(z);
  const vorschau = { objekt: k, jahr: jahr, festschreiben: neuFest.map((x) => ({ schritt: x, name: (SCHRITTE.find((s) => s[0] === x) || [x, x])[1] })),
    schon_fest: Object.keys(alt).filter((x) => alt[x]), steuerstand: stNeu ? { alt: STATUS[stAlt], neu: STATUS[stNeu] } : undefined,
    folge: neuFest.length ? 'Festgeschriebene Schritte gelten als erledigt. Miete und Steuer dieses Jahres lassen sich in DealPilot erst nach dem Freigeben im Jahresabgleich wieder ändern.' : undefined };
  if (a.bestaetigt !== true) {
    return Object.assign({ ok: false, rueckfrage: true, nicht_ausgefuehrt: true }, vorschau,
      { hinweis: 'NICHTS geändert. Nenne Objekt, Jahr und die Schritte und frag den Nutzer. Erst nach seinem Ja naechster_aufruf senden.' });
  }
  const neu = Object.assign({}, jb);
  if (neuFest.length) {
    const heuteIso = new Date().toISOString().slice(0, 10);
    const f = {}; FEST.forEach((x) => { if (alt[x]) f[x] = String(alt[x]); }); neuFest.forEach((x) => { f[x] = heuteIso; });
    neu.fest = f;
    const prot = (Array.isArray(jb.fest_protokoll) ? jb.fest_protokoll : []).slice(-29);
    prot.push({ am: new Date().toISOString(), aktion: 'festgeschrieben', schritte: neuFest, wer: 'DealPilot für Claude' });
    neu.fest_protokoll = prot;
  }
  if (stNeu) { if (stNeu === 'geplant') delete neu.steuer_status; else neu.steuer_status = stNeu; }
  neu.geaendert_am = new Date().toISOString();
  const daten = Object.assign({}, z.data, { _jahre: Object.assign({}, jbAlle, { [String(jahr)]: neu }) });
  const r = await query('UPDATE objects SET data = $3::jsonb, updated_at = now(), version = version + 1 '
    + 'WHERE id = $1 AND user_id = $2 AND version = $4 AND kunden_freigabe_id IS NULL RETURNING version', [z.id, ctx.userId, JSON.stringify(daten), z.version]);
  if (!r.rowCount) return { ok: false, hinweis: 'Das Objekt wurde inzwischen geändert (oder ist ein schreibgeschützter Kundenstand). Nichts geändert. Neu lesen und noch einmal fragen.' };
  return Object.assign({ ok: true, ausgefuehrt: true }, vorschau, { link: link(ctx.basis, z.id, 'pilot'),
    hinweis: (neuFest.length ? 'Festgeschrieben: ' + vorschau.festschreiben.map((x) => x.name).join(', ') + ' ' + jahr + '. ' : '')
      + (stNeu ? 'Steuerstand ' + jahr + ': ' + STATUS[stNeu] + '. ' : '') + 'Freigeben geht in DealPilot im Jahresabgleich.' });
}

/* ── Schemas und Liste ───────────────────────────────────────────────── */
const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const N = { type: ['number', 'null'] }, S = { type: ['string', 'null'] };
function schema(props) {
  return { type: 'object', properties: Object.assign({ ok: { type: 'boolean' }, art: { type: 'string' }, hinweis: S }, props || {}), required: ['ok', 'art'] };
}
const WERKZEUGE = [
  { name: 'steuer_verlauf', stufe: 'lesen', fn: steuer_verlauf, titel: 'Steuerverlauf mit Grafik', ansicht: true,
    beschreibung: 'Steuerverlauf eines Objekts über alle gespeicherten Jahre wie im Reiter Steuer, mit Ansicht: je Jahr Einnahmen, Werbungskosten nach Gruppe '
      + '(Finanzierung, AfA, Bewirtschaftung, Erhaltung, Verwaltung, Sonstiges), AfA, Ergebnis V+V und Steuerwirkung (Erstattung oder Nachzahlung), '
      + 'dazu Wendepunkt, Ende der Zinsbindung und Spekulationsfrist. Werte wie in DealPilot gespeichert. Keine Steuerberatung.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID, von: { type: 'integer', description: 'erstes Jahr (optional)' }, bis: { type: 'integer', description: 'letztes Jahr (optional)' } },
      required: ['id'], additionalProperties: false },
    ausgabe: schema({ id: S, adresse: S, jahre: { type: 'array', items: { type: 'object', properties: { jahr: { type: 'integer' }, einnahmen: N, werbungskosten: N, ergebnis_vv: N, steuerwirkung: N } } },
      summen: { type: 'object' }, wendepunkt: { type: ['integer', 'null'] }, link: S }) },
  { name: 'objekt_cockpit', stufe: 'lesen', fn: objekt_cockpit, titel: 'Objekt-Cockpit', ansicht: true,
    beschreibung: 'Objekt-Cockpit eines Bestandsobjekts wie in DealPilot, mit Ansicht: Score, Kennzahlen, Plan gegen Ist je Jahr (Miete, Restschuld, beim Ankauf '
      + 'eingefroren), Soll/Ist der Kennzahlen seit dem Ankauf, Mietentwicklung (Bestand, Mieterhöhung, Zielbild), Restschuld und Zinsbindung, Hausgeld, '
      + 'Steuer je Jahr und offene Punkte. Werte wie in DealPilot gespeichert.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false },
    ausgabe: schema({ id: S, jahre: { type: 'array' }, soll_ist: { type: ['object', 'null'] }, hausgeld: { type: ['object', 'null'] }, offene_punkte: { type: 'array' }, link: S }) },
  { name: 'jahresabschluss', stufe: 'lesen', fn: jahresabschluss, titel: 'Jahresabschluss', ansicht: true,
    beschreibung: 'Jahresabschluss eines Jahres je Bestandsobjekt oder für das ganze Portfolio, mit Ansicht: die fünf Schritte wie der Assistent in DealPilot '
      + '(Miete, Wert, Haus & Belege, Steuer, Festschreiben), Jahreszahlen (Einnahmen, Werbungskosten, Ergebnis V+V, Steuerwirkung, Plan gegen Ist), '
      + 'die Steuer-Checkliste und die Unterlagen, die für das Jahr noch fehlen, je Objekt mit dem Weg zum Hochladen. Keine Steuerberatung.',
    parameter: { type: 'object', properties: { jahr: { type: 'integer', description: 'Jahr des Abschlusses, ohne Angabe das Vorjahr' }, id: OBJEKT_ID }, additionalProperties: false },
    ausgabe: schema({ jahr: { type: 'integer' }, anzahl: N, summe: { type: 'object' }, objekte: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, ampel: S, unterlagen_fehlen: { type: 'array' } } } } }) },
  { name: 'jahresabschluss_festschreiben', stufe: 'schreiben', fn: jahresabschluss_festschreiben, titel: 'Jahr festschreiben',
    beschreibung: 'Schreibt für ein vergangenes Jahr Schritte des Jahresabschlusses fest (miete, steuer, wert, haus, ohne Angabe alle vier) und/oder setzt den '
      + 'Steuerstand (geplant, erklaert, bescheid), wie im Jahresabgleich in DealPilot, mit Protokoll. Ohne Bestätigung nur die Rückfrage. '
      + 'Freigeben geht nur in DealPilot.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    parameter: { type: 'object', properties: { id: OBJEKT_ID, jahr: { type: 'integer', description: 'vergangenes Jahr' },
      schritte: { type: 'array', items: { type: 'string', enum: FEST }, description: 'miete, steuer, wert, haus (ohne Angabe alle vier)' },
      steuerstand: { type: 'string', enum: Object.keys(STATUS), description: 'geplant, erklaert oder bescheid' } },
      required: ['id', 'jahr'], additionalProperties: false },
    ausgabe: schema({ jahr: N, festschreiben: { type: 'array' }, link: S }) }
];

/* ── Markdown (Rückfall ohne Ansicht), aus dem pseudonymisierten Ergebnis ── */
function eur(x) { return x == null || !Number.isFinite(Number(x)) ? 'nicht hinterlegt' : Number(x).toLocaleString('de-DE', { maximumFractionDigits: 0 }) + ' €'; }
const zelle = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' ');
function tab(k, z) { return '| ' + k.map(zelle).join(' | ') + ' |\n|' + k.map(() => '---').join('|') + '|\n' + z.map((r) => '| ' + r.map(zelle).join(' | ') + ' |').join('\n'); }
const STAND = { erledigt: 'erledigt', festgeschrieben: 'festgeschrieben', offen: 'offen', teilweise: 'teilweise', in_der_app: 'in der App', erst_nach_jahresende: 'nach Jahresende' };
function markdown(e) {
  if (e.art === 'steuerverlauf') {
    return '## Steuerverlauf ' + e.adresse + '\n\n' + tab(['Jahr', 'Einnahmen', 'Werbungskosten', 'davon AfA', 'Ergebnis V+V', 'Steuerwirkung', 'Stand'],
      e.jahre.map((r) => [r.jahr, eur(r.einnahmen), eur(r.werbungskosten), eur(r.afa), eur(r.ergebnis_vv), (r.steuerwirkung > 0 ? 'Erstattung ' : r.steuerwirkung < 0 ? 'Nachzahlung ' : '') + eur(Math.abs(r.steuerwirkung || 0)), STATUS[r.stand] || r.stand]))
      + '\n\n**Summe:** Ergebnis V+V ' + eur(e.summen.ergebnis_vv) + ', Steuerwirkung ' + eur(e.summen.steuerwirkung)
      + (e.wendepunkt ? '\n\n**Wendepunkt:** ab ' + e.wendepunkt + ' dauerhaft Gewinn aus V+V.' : '')
      + (e.ereignisse.length ? '\n\n' + e.ereignisse.map((x) => '- ' + x.jahr + ': ' + x.text).join('\n') : '')
      + '\n\n' + e.nicht_enthalten.join(' ') + '\n\n[Reiter Steuer öffnen](' + e.link + ')';
  }
  if (e.art === 'cockpit') {
    const t = ['## Objekt-Cockpit ' + (e.objekt && e.objekt.adresse)];
    if (e.jahre.length) t.push('**Plan gegen Ist je Jahr**\n\n' + tab(['Jahr', 'Miete Plan', 'Miete Ist', 'Abweichung', 'Restschuld Plan', 'Restschuld Ist', 'Steuer'],
      e.jahre.map((j) => [j.jahr, eur(j.miete_plan), eur(j.miete_ist), j.miete_abweichung == null ? '' : eur(j.miete_abweichung), eur(j.restschuld_plan), eur(j.restschuld_ist), STATUS[j.steuerstand] || j.steuerstand])));
    if (e.soll_ist) t.push('**Soll/Ist seit dem Ankauf** (' + (e.soll_ist.stichtag || '') + ')\n\n' + tab(['Kennzahl', 'Ankauf', 'Heute', 'Richtung'], e.soll_ist.zeilen.map((x) => [x.kennzahl, x.ankauf, x.heute, x.richtung])));
    if (e.finanzierung) t.push('**Finanzierung:** Darlehen ' + eur(e.finanzierung.darlehen) + ', Restschuld Ende Zinsbindung ' + eur(e.finanzierung.restschuld_bindungsende) + (e.finanzierung.bindung_ende ? ' (' + e.finanzierung.bindung_ende + ')' : ''));
    if (e.hausgeld) t.push('**Hausgeld im Plan:** ' + eur(e.hausgeld.plan_monat.gesamt) + ' im Monat');
    if (e.offene_punkte.length) t.push('**Offene Punkte**\n' + e.offene_punkte.map((x) => '- ' + x.art + ': ' + x.was).join('\n'));
    return t.join('\n\n') + '\n\n[Objekt-Cockpit öffnen](' + e.link + ')';
  }
  if (e.art === 'jahresabschluss') {
    if (!e.anzahl) return e.hinweis || 'Kein Objekt im Bestand.';
    return '## Jahresabschluss ' + e.jahr + '\n\n' + e.objekte.map((o) => '### ' + o.adresse + ' (' + o.ampel + ')\n\n'
      + tab(['Schritt', 'Stand'], o.schritte.map((s) => [s.name, STAND[s.stand] || s.stand]))
      + (o.steuer ? '\n\nErgebnis V+V ' + eur(o.steuer.ergebnis_vv) + ', Steuerwirkung ' + eur(o.steuer.steuerwirkung) : '')
      + (o.unterlagen_fehlen.length ? '\n\n**Fehlt noch:**\n' + o.unterlagen_fehlen.map((u) => '- ' + u.unterlage).join('\n') : '\n\nAlle Unterlagen da.')
      + '\n\n[Im Objekt-Cockpit öffnen](' + o.link + ')').join('\n\n');
  }
  return e.hinweis || '';
}

module.exports = { hausgeld, WERKZEUGE, markdown, steuer_verlauf, objekt_cockpit, jahresabschluss, jahresabschluss_festschreiben, verlaufZeile, wendepunkt, planGegenIst, schritte, WK_GRUPPEN, UNTERLAGE };
