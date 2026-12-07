#!/usr/bin/env node
/* mh-fuehrung-1 · Führung „Mieterhöhung vorbereiten" / „Erhöhung eintragen" (jahresabgleich.js zuMiete, mieterhoehungen.js
 * Entwurf) an den ECHTEN Dateien, ohne Browser. Erfundene Daten.
 *
 *  Z  Sprungziel: ETW, EFH und MFH, mit und ohne Ausblendung durch den Detailgrad (nachgebautes DOM). Ziel ist die Liste
 *     der Mieterhöhungen (#mv-erh-host bzw. #mfh-we-erh-liste der Wohnung mit Luft), nie #zb_soll_qm (Ursache 06.12.2026).
 *  K  Entwurf-Werte gleich den Kernwerten (mietpotenzial-kern.js sollFuer/teil558, mieterhoehungen.js mieteMonat)
 *  S  Nichts wird ohne „Übernehmen" gespeichert (Liste, setzen, DpSpeichernFolge), Verwerfen räumt weg
 *  D  Datum-Regel mit Beispielen: 12 Monate Sperre + Beginn des dritten Monats nach Zugang, Mietbeginn ersatzweise
 *  T  Texte ohne „–" und „;", Hinweis keine Rechtsberatung, Buster
 *
 * Aufruf: node tools/mh-fuehrung-pruefen.mjs   (RC=0 sauber) */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let gruen = 0, rot = 0;
const ok = (b, t) => { if (b) gruen++; else { rot++; console.log('  ROT  ' + t); } };

/* ── kleines DOM ─────────────────────────────────────────────── */
function knoten(id, o = {}) {
  const n = { id, tagName: 'DIV', _sichtbar: o.sichtbar !== false, dg: o.dg || 1, sec: o.sec || null, innerHTML: '', parentElement: null, style: {}, onclick: null,
    classList: { add() {}, remove() {}, contains: () => false }, getAttribute: () => null, scrollIntoView() { n._gerollt = (n._gerollt || 0) + 1; }, focus() {},
    get offsetParent() { return n._sichtbar ? {} : null; }, get offsetWidth() { return n._sichtbar ? 100 : 0; },
    getBoundingClientRect() { return { top: 500, height: n._sichtbar ? 40 : 0, bottom: 540 }; },
    closest(sel) { if (sel === '.sec') return n.sec ? { id: n.sec } : null; return null; },
    querySelector(sel) { if (sel === '[data-erh-entwurf]') return /data-erh-entwurf/.test(n.innerHTML) ? Object.assign(knoten('entwurf', { sichtbar: n._sichtbar }), { _in: n }) : null; return null; },
    querySelectorAll(sel) { return []; } };
  return n;
}
function welt({ mfh = false, art = 'ETW', karteDg = 2, stufe = 3, einheiten = null, nkm = '700', letzte = '', beginn = '' } = {}) {
  const el = {}, timers = [];
  const add = (n) => { el[n.id] = n; return n; };
  add(knoten('mv-objekt-karte', { dg: karteDg, sec: 's2' }));
  add(knoten('mv-erh-host', { dg: karteDg, sec: 's2' }));
  add(knoten('zb_soll_qm', { sichtbar: false, dg: 3, sec: 's2' }));   /* im zugeklappten #zb-inhalt */
  add(knoten('mv_letzte_erhoehung', { dg: karteDg, sec: 's2' }));
  add(knoten('mfh-we-erh-liste', { sichtbar: false }));
  const feld = { nkm, mv_letzte_erhoehung: letzte, mv_letzte_erhoehung_betrag: '', mv_beginn: beginn };
  for (const k in feld) { if (!el[k]) add(knoten(k)); el[k].value = feld[k]; }
  let reiter = null, gesetzt = null, gespeichert = 0;
  const tab = { click() { reiter = 's2'; } };
  const doc = { getElementById: (id) => el[id] || null, querySelector: (s) => (/data-target-sec="s2"/.test(s) ? tab : null), querySelectorAll: () => [],
    addEventListener() {}, head: { appendChild() {} }, createElement: () => knoten('x') };
  const ctx = { console, Date, Math, JSON, parseInt, parseFloat, isFinite, String, Number, Object, Array, Promise, RegExp,
    setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {}, document: doc, addEventListener() {}, dispatchEvent() {}, CustomEvent: function () {}, Event: function () {},
    scrollTo() {}, _currentObjKey: 'test-' + art, _currentObjData: { _erhoehungen: [] } };
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.DpSpeichernFolge = () => { gespeichert++; };
  ctx.DpDetailgrad = { stufe: () => gesetzt || stufe, ebene: (n) => n.dg || 1, ausgeblendet: (n) => (n.dg || 1) > (gesetzt || stufe),
    setzen: (n, o) => { gesetzt = { n, o }.n; ctx._dgOpt = o; } };
  if (mfh) {
    ctx._dpMfh = { einheiten };
    ctx.DpMfhEinheiten = { artMitEinheiten: () => true, einheitOeffnen: (i) => { ctx._geoeffnet = i; el['mfh-we-erh-liste']._sichtbar = true;
      ctx.DpErhoehungen.einheitBinden(el['mfh-we-erh-liste'], einheiten[i]); } };
  } else ctx.DpMfhEinheiten = { artMitEinheiten: () => false };
  vm.createContext(ctx);
  for (const f of ['mietpotenzial-kern.js', 'mieterhoehungen.js', 'jahresabgleich.js']) vm.runInContext(lies('frontend/js/' + f), ctx);
  /* Modell wie potenzial.js es liefert (Vergleichsmiete, Kappung) - nur die Felder, die mpQuellen liest */
  const wfl = 100;
  ctx.DpPotenzial = { modell: () => mfh
    ? { art: 'mfh', kappung: { pct: 20 }, vgl: { qm: 9, quelle_art: 'mietspiegel' }, wohnungen: einheiten.map((e, i) => ({ i, nr: e.nr, ist: Number(e.ist), wfl: Number(e.wfl), status: 'vermietet', art: 'wohnen' })) }
    : { art: 'einzel', kappung: { pct: 20 }, vgl: { qm: 9, quelle_art: 'mietspiegel' }, wohnungen: [{ i: 0, ist: Number(nkm), wfl, status: 'vermietet', art: 'wohnen' }] } };
  const lauf = () => { for (let i = 0; i < 80 && timers.length; i++) timers.shift()(); };
  return { ctx, el, lauf, get reiter() { return reiter; }, get gesetzt() { return gesetzt; }, get gespeichert() { return gespeichert; } };
}

/* ── Z · Sprungziel ─────────────────────────────────────────── */
for (const art of ['ETW', 'EFH']) for (const [stufe, name] of [[3, 'Experte'], [1, 'Einsteiger (Karte Mietvertrag ausgeblendet)']]) {
  const w = welt({ art, stufe });
  if (stufe < 2) w.el['mv-erh-host']._sichtbar = true;   /* wird durch das Einblenden sichtbar */
  const r = w.ctx.DpJahresabgleich.zuMiete('mh'); w.lauf();
  ok(r === 'objekt', `Z ${art} ${name}: Weg über das Objekt (${r})`);
  ok(w.reiter === 's2', `Z ${art} ${name}: Reiter Miete geöffnet`);
  ok(/data-erh-entwurf/.test(w.el['mv-erh-host'].innerHTML), `Z ${art} ${name}: Entwurf steht in der Liste der Mieterhöhungen (#mv-erh-host)`);
  ok(!w.el['zb_soll_qm']._gerollt, `Z ${art} ${name}: nicht zum verborgenen #zb_soll_qm gerollt (Ursache 06.12.)`);
  if (stufe < 2) ok(w.gesetzt === 2 && w.ctx._dgOpt && w.ctx._dgOpt.fluechtig === true, `Z ${art} ${name}: Detailgrad nur flüchtig auf 2 (keine Einstellung geändert)`);
  else ok(w.gesetzt == null, `Z ${art} ${name}: Detailgrad unberührt`);
  if (stufe < 2) ok(/ausgeblendet/.test(w.el['mv-erh-host'].innerHTML), `Z ${art} ${name}: Entwurf sagt, dass die Karte eingeblendet wurde`);
}
{
  const einheiten = [{ nr: '1', ist: '720', wfl: '80', erhoehungen: [], mv_letzte_erhoehung: '2024-01-01' }, { nr: '2', ist: '500', wfl: '80', erhoehungen: [], mv_beginn: '2020-01-01' }];
  for (const [stufe, name] of [[3, 'Experte'], [1, 'Einsteiger']]) {
    const w = welt({ mfh: true, art: 'MFH', einheiten, stufe });
    const r = w.ctx.DpJahresabgleich.zuMiete('mh'); w.lauf();
    ok(r === 'einheit' && w.ctx._geoeffnet === 1, `Z MFH ${name}: Wohnung mit Luft (Nr. 2, Index 1) im Fenster Einheiten geöffnet (${w.ctx._geoeffnet})`);
    ok(/data-erh-entwurf/.test(w.el['mfh-we-erh-liste'].innerHTML) && /Wohnung 2/.test(w.el['mfh-we-erh-liste'].innerHTML), `Z MFH ${name}: Entwurf an der Liste dieser Wohnung`);
    ok(w.gesetzt == null, `Z MFH ${name}: das Fenster Einheiten hängt nicht am Detailgrad`);
  }
}
{ /* mh-fuehrung-1a: Wohnung mit Luft HEUTE, auch wenn die erste keine hat (gemessen Musterpark 21: Whg. 1 geöffnet, Luft in 2 und 6) */
  const einheiten = [{ nr: '1', ist: '720', wfl: '80', erhoehungen: [] }, { nr: '2', ist: '720', wfl: '80', erhoehungen: [] }, { nr: '3', ist: '600', wfl: '80', erhoehungen: [], mv_beginn: '2018-01-01' }];
  const w = welt({ mfh: true, art: 'MFH', einheiten }); w.ctx.DpJahresabgleich.zuMiete('mh'); w.lauf();
  ok(w.ctx._geoeffnet === 2 && /Wohnung 3/.test(w.el['mfh-we-erh-liste'].innerHTML), `Z MFH: Wohnung 3 (einzige mit Luft) geöffnet (${w.ctx._geoeffnet})`);
}
{ /* 'erh': dieselbe Führung ohne Vorbelegung */
  const w = welt({ art: 'ETW' }); w.ctx.DpJahresabgleich.zuMiete('erh'); w.lauf();
  const h = w.el['mv-erh-host'].innerHTML;
  ok(/data-erh-entwurf/.test(h) && /Mieterhöhung eintragen/.test(h) && !/vorbereitet/.test(h), 'Z erh: Führung ohne Vorbelegung');
  ok(/data-erh-feld="auf" value=""/.test(h) && /data-erh-feld="datum" value=""/.test(h), 'Z erh: Felder leer');
}
{ const src = lies('frontend/js/jahresabgleich.js'), zm = src.slice(src.indexOf('function zuMiete('), src.indexOf('/* ── v4090 · Geführter Ablauf'));
  ok(!/zb_soll_qm/.test(zm), 'Z Quelle: zuMiete nennt #zb_soll_qm nicht mehr als Ziel'); }

/* ── K · Entwurf = Kern ─────────────────────────────────────── */
{
  const w = welt({ art: 'ETW', nkm: '700', letzte: '2025-06-01' });
  const K = w.ctx.DpMietpotenzial, JA = w.ctx.DpJahresabgleich;
  const q = { nr: '', liste: [], heute: 700, letzte: '2025-06-01', betrag: '', wfl: 100, vgl_qm: 9, vgl_art: 'mietspiegel' };
  for (const [kapp, vgl] of [[20, 9], [15, 9], [20, 7.5], [15, 20]]) {
    const qq = Object.assign({}, q, { vgl_qm: vgl });
    const en = JA.entwurfRein(qq, '2026-12-04', { kapp: { pct: kapp } }, K, w.ctx.DpErhoehungen);
    const s = K.sollFuer({ ist: 700, wfl: 100, status: 'vermietet', vgl_qm: '', mv_art: '', art: 'wohnen', mv_letzte_erhoehung: '2025-06-01', mv_letzte_erhoehung_betrag: '', massnahmen: [] },
      { kapp: { pct: kapp }, vgl_qm: vgl, vgl_art: 'mietspiegel', heute: '2026-12' });
    const zul = s.miete != null ? K.teil558(s, 700) : 700;
    ok(en.von === 700, `K kapp ${kapp} vgl ${vgl}: von = heutige Miete 700 (${en.von})`);
    ok(zul > 700.5 ? Math.abs(en.auf - zul) < 0.005 : en.auf == null, `K kapp ${kapp} vgl ${vgl}: auf = Kern ${zul} (${en.auf})`);
  }
  const en = JA.entwurfRein(q, '2026-12-04', { kapp: { pct: 20 } }, K, w.ctx.DpErhoehungen);
  ok(en.auf === 840 && /Kappungsgrenze 20/.test(en.grenze), `K Beispiel: 700 €, 100 m², Mietspiegel 9 € → Kappung 20 % = 840 € (${en.auf}, ${en.grenze})`);
  /* zuMiete übernimmt genau diese Werte in den Entwurf */
  const w2 = welt({ art: 'ETW', nkm: '700', letzte: '2025-06-01' });
  w2.ctx.DpJahresabgleich.zuMiete('mh'); w2.lauf();
  const h = w2.el['mv-erh-host'].innerHTML;
  ok(/data-erh-feld="von" value="700"/.test(h) && /data-erh-feld="auf" value="840"/.test(h), 'K zuMiete: Entwurf trägt von 700 und auf 840');
  ok(/<option value="558" selected>/.test(h), 'K zuMiete: Art § 558 vorgewählt');
}

/* ── S · nichts ohne Übernehmen ─────────────────────────────── */
{
  const w = welt({ art: 'ETW', nkm: '700', letzte: '2025-06-01' });
  const E = w.ctx.DpErhoehungen, host = w.el['mv-erh-host'];
  w.ctx.DpJahresabgleich.zuMiete('mh'); w.lauf();
  ok(w.ctx._currentObjData._erhoehungen.length === 0 && w.gespeichert === 0, 'S nach dem Klick: Liste leer, nichts gespeichert');
  ok(!('_entwurf' in w.ctx._currentObjData) && !JSON.stringify(w.ctx._currentObjData).includes('840'), 'S Entwurf liegt nicht im Objekt');
  const klick = (attr) => host.onclick({ target: { closest: (s) => (s === '[' + attr + ']' ? {} : null) }, preventDefault() {} });
  klick('data-erh-verwerfen');
  ok(!/data-erh-entwurf/.test(host.innerHTML) && w.gespeichert === 0 && w.ctx._currentObjData._erhoehungen.length === 0, 'S Verwerfen: Entwurf weg, nichts gespeichert');
  /* erneut vorbereiten, dann Übernehmen mit den Werten aus den Feldern */
  w.ctx.DpJahresabgleich.zuMiete('mh'); w.lauf();
  const werte = {}; host.innerHTML.replace(/data-erh-feld="(\w+)"(?: value="([^"]*)")?/g, (_, k, v) => { werte[k] = v || ''; });
  werte.art = '558';
  host.querySelectorAll = (s) => (s === '[data-erh-feld]' ? Object.entries(werte).map(([k, v]) => ({ getAttribute: () => k, value: v })) : []);
  host.querySelector = () => null;
  klick('data-erh-neu');
  const l = w.ctx._currentObjData._erhoehungen;
  ok(l.length === 1 && l[0].art === '558' && l[0].von === 700 && l[0].auf === 840 && l[0].datum === werte.datum, 'S Übernehmen: genau ein Eintrag mit den Entwurfswerten (' + JSON.stringify(l[0] && [l[0].datum, l[0].von, l[0].auf]) + ')');
  ok(w.gespeichert === 1, 'S Übernehmen: einmal gespeichert (DpSpeichernFolge)');
  ok(!/data-erh-entwurf/.test(host.innerHTML), 'S nach Übernehmen kein Entwurf mehr');
}

/* ── D · Datum-Regel ───────────────────────────────────────── */
{
  const w = welt({}); const K = w.ctx.DpMietpotenzial, JA = w.ctx.DpJahresabgleich, E = w.ctx.DpErhoehungen;
  const q0 = { liste: [], heute: 700, wfl: 100, vgl_qm: 9, vgl_art: 'mietspiegel' }, c = { kapp: { pct: 20 } };
  const fall = (o, heute, soll, basis, t) => { const r = JA.entwurfRein(Object.assign({}, q0, o), heute, c, K, E);
    ok(r.datum === soll && r.basis === basis, `D ${t}: wirksam ab ${soll}, Basis ${basis} (${r.datum}, ${r.basis})`); return r; };
  fall({ letzte: '2025-10-01' }, '2026-12-04', '2027-03-01', 'letzte', 'letzte Erhöhung 01.10.2025, heute 04.12.2026: Sperre vorbei, Zugang 12/2026 → 01.03.2027');
  fall({ letzte: '2026-03-15' }, '2026-12-04', '2027-06-01', 'letzte', 'letzte Erhöhung 15.03.2026: verlangbar 03/2027, wirksam 01.06.2027 (15 Monate)');
  fall({ liste: [{ datum: '2026-01-01', art: '558', von: 650, auf: 700 }] }, '2026-12-04', '2027-04-01', 'letzte', 'Liste: Erhöhung 01.01.2026 → 01.04.2027');
  fall({ liste: [{ datum: '2026-01-01', art: '559', von: 650, auf: 700 }], beginn: '2019-05-01' }, '2026-12-04', '2027-03-01', 'beginn', '§ 559 setzt keine Sperre, Mietbeginn 2019 → 01.03.2027');
  fall({ beginn: '2026-06-01' }, '2026-12-04', '2027-09-01', 'beginn', 'ohne Erhöhung zählt der Mietbeginn 01.06.2026 → 01.09.2027');
  const r = fall({}, '2026-12-04', '2027-03-01', null, 'ohne letzte Erhöhung und Mietbeginn: ab Zugang heute');
  const rk = JA.entwurfRein(Object.assign({}, q0, { liste: [{ datum: '2027-02-01', art: '558', von: 655, auf: 680 }], beginn: '2017-11-01' }), '2026-12-04', c, K, E);
  ok(rk.kommt && rk.kommt.datum === '2027-02-01' && !rk.luft && rk.auf == null && /schon eingetragen/.test(JA.entwurfText(rk)), 'D eingetragene künftige Erhöhung: kein zweiter Vorschlag, Text nennt sie');
  ok(/nicht geprüft/.test(JA.entwurfText(r)), 'D ohne Angaben sagt der Text, dass die Sperrfrist nicht geprüft ist');
  ok(K.wirksamNachZugang('2026-12-20', '558') === '2027-03-01', 'D Kern: Zugang 20.12.2026 → 01.03.2027 (§ 558b Abs. 1)');
}

/* ── T · Texte und Buster ──────────────────────────────────── */
{
  const w = welt({ art: 'ETW', letzte: '2025-06-01' }); w.ctx.DpJahresabgleich.zuMiete('mh'); w.lauf();
  const text = w.el['mv-erh-host'].innerHTML.replace(/<[^>]+>/g, ' ');
  const eb = text.slice(text.indexOf('Mieterhöhung vorbereitet'));
  ok(!/[–;]/.test(eb.replace(/&[a-z]+;/g, '')), 'T Entwurf ohne „–" und „;"');
  ok(/So gehst du vor/.test(eb) && /Textform/.test(eb) && /Zustimmung abwarten/.test(eb) && /keine Rechtsberatung/.test(eb), 'T Weg in drei Schritten, Hinweis keine Rechtsberatung');
  const pk = lies('frontend/js/partner-kunden.js');
  ok(/DpDetailgrad\.setzen = function \(n, opt\).*s0\.call\(this, n, opt\)/.test(pk), 'T partner-kunden.js reicht opt (fluechtig) an DpDetailgrad.setzen durch, sonst wird das Einblenden zur Einstellung');
  const idx = lies('frontend/index.html');
  ok(/js\/jahresabgleich\.js\?v=(mh-fuehrung-1|v6310)/.test(idx) && /js\/mieterhoehungen\.js\?v=(mh-fuehrung-1|v6310)/.test(idx), 'T Buster mh-fuehrung-1 (seit v6310 v6310) in index.html');
}

console.log(`mh-fuehrung-pruefen: ${gruen} grün, ${rot} rot`);
process.exit(rot ? 1 : 0);
