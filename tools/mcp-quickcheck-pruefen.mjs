#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-quickcheck-pruefen.mjs — v6090 · Quick-Check im Claude-Connector == Quick-Check der App (v7340: Zielrendite und Zielkaufpreis wie die App, Abschnitt 6)

   Marcel 04.12.2026: „die komplette Auswertung, wie wir sie im Quick-Check haben“.
   Referenz ist die MESSUNG in der App (Staging, 04.12.2026, Dateien/MCP/v6090/app-*.jpg): der sichtbare Text der
   Bewertungskarte (#qcb-host) für vier Fälle, eingefroren in tools/mcp-quickcheck/app-referenz.json mit den Eingaben,
   den einen Mietspiegelwerten der Anfrage und dem Gemeindeschlüssel.

   A  ohne Datenbank, an den ECHTEN Dateien:
      1  Kern: frontend/js/qc-auswertung.js == Spiegel im Backend (Byte für Byte), quickcheck-app.html ruft ihn
         (Kaufnebenkosten, Eigenkapital, Mietkette, Score, Cashflow-null-Preis, Dafür/Dagegen, Urteil, Karte) und trägt die
         alte Inline-Rechnung nicht mehr.
      2  Je Fall: quickcheck_auswertung über mcpRpc (tools/call) → Text der Karte (Ersteinschätzung, Prüfsteine,
         Zielkaufpreis, angesetzte Miete, Mietpotenzial, Dafür/Dagegen) == App-Text (ohne Leerraum, ohne Groß/klein),
         Score == App, Zustand entfällt ohne Angabe (qc-fix-1).
      3  Rückfrage statt Annahme bei fehlender Pflichtangabe (Hausgeld, nicht umlagefähiger Anteil, Kaufpreis, PLZ).
      4  Anbindung: tools/list (outputSchema, eigene Ansicht), resources/read (keine externen Quellen), structuredContent
         passt zum Schema, Text-Rückfall mit Tabellen, so_sagen sprechbar, Übernehmen ohne Bestätigung schreibt nichts.
      Gegenproben: verfälschter App-Text, Zustand gesetzt → ROT erwartet.
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-quickcheck-pruefen.live.cjs per stdin), eigenes
      Testkonto @mcp-quickcheck-pruefer.dealpilot.test über die echte Anmeldung (OAuth + PKCE), echte Mietspiegel-Route
      und Marktzins, räumt im finally ab.
   Aufruf:  node tools/mcp-quickcheck-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

const POOL = { _q: async () => ({ rowCount: 0, rows: [] }) };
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
const REF = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-quickcheck', 'app-referenz.json'), 'utf8'));

/* Profil wie bei der App-Messung: Einstellungen ungesetzt (Vorgaben aus config.js), Lageklassen 3,75/5/7, eigene Gewichte */
const PROFIL = { investment: {}, lage: { klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: 5 }, C: { ziel_bmr: 7 } } },
  ds: { eigen: '1', weights: JSON.stringify({ cashflow: 20, rendite: 22, ltv: 14, risiko: 14, potenzial: 30 }) }, schwellen: {} };
const QC = require(B('services/mcp/quickcheck.js'));
QC._setzeDeps({ profil: async () => PROFIL, bauzins: async () => null, ags: async (plz) => REF.ags[plz] || null,
  mietspiegel: async (uid, q) => REF.mietspiegel[q.ags] || null, faktorOhne: async () => null });
const RPC = require(B('services/mcpRpc.js'));
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));
const Z = { user_id: 'u1', zugang_id: 51, role: 'user', zustand: {}, dokumente_lesen: false };
let rid = 0;
const rpc = (method, params) => RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, Z, 'https://app.staging.dealpilot.immo');
const ruf = async (name, args) => (await rpc('tools/call', { name, arguments: args || {} })).result;

/* Eingaben des Quick-Checks (QcEngine.getInputs) → Parameter des Werkzeugs. Eigenkapital und Zins kamen in der App vom
   Beleihungsknopf (100 %) bzw. vom Marktzins für 100 % Beleihung: hier dieselbe Beleihung (Vorgabe) und derselbe Zins. */
const num = (v) => { const s = String(v == null ? '' : v).trim(); if (!s) return undefined; return Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s)); };
function argumente(i) {
  const a = { kaufpreis: num(i.kp), nettokaltmiete_monat: num(i.nkm), wohnflaeche: num(i.wfl), plz: i.plz, ort: i.ort, objektart: i.objektart || undefined,
    baujahr: num(i.bj), einheiten: num(i.einheiten), zustand: i.zustand || 'keine_angabe', hausgeld_monat: num(i.hg), nicht_umlagefaehig_prozent: num(i.hg_split),
    zins: num(i.zins), tilgung: num(i.tilg), lageklasse: i.lageklasse || undefined };
  Object.keys(a).forEach((k) => a[k] === undefined && delete a[k]);
  return a;
}
/* Der Kartentext aus dem structuredContent, in der Reihenfolge der App (#qcb-host) */
function kartentext(e) {
  const s = e.ersteinschaetzung, t = [];
  t.push(Math.round(s.score), 'Ersteinschätzung · ' + s.label, s.ueberschrift, s.begruendung, 'Lageklasse', 'A', 'B', 'C', s.ziel_text || 'keine Lageklasse');
  e.pruefsteine.forEach((p) => { t.push(p.titel, p.wert, p.unter, p.text); if (p.mehr) t.push('Annahme je Gewerk'); });
  if (e.zielkaufpreis) { t.push('Zielkaufpreis · was der Preis sein müsste'); e.zielkaufpreis.karten.forEach((c) => t.push(c.titel, c.wert, c.unter));
    if (e.zielkaufpreis.zweite_stufe) t.push(e.zielkaufpreis.zweite_stufe.titel, e.zielkaufpreis.zweite_stufe.wert, e.zielkaufpreis.zweite_stufe.unter); t.push(e.zielkaufpreis.hinweis); }
  if (e.miete) { t.push('Angesetzte Miete', e.miete.text, e.miete.wert, ...e.miete.zeilen, e.miete.potenzial_text); if (e.miete.recht.length) t.push(e.miete.recht.join(' · ') + '.'); }
  if (e.mietpotenzial) { t.push('Mietpotenzial'); e.mietpotenzial.balken.forEach((b) => t.push(b.wert, b.plus, b.titel)); t.push(e.mietpotenzial.text, e.mietpotenzial.hinweis); }
  t.push('Dafür', ...(e.dafuer.length ? e.dafuer : ['keine']), 'Dagegen', ...(e.dagegen.length ? e.dagegen : ['Keine kritischen Punkte']));
  return t.filter((x) => x != null && x !== '').join(' ');
}
const norm = (s) => String(s).replace(/\s+/g, '').toLowerCase();
function ersterUnterschied(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= Math.max(a.length, b.length) ? -1 : i; }

console.log('A · ohne Datenbank');
/* ── 1 · Kern ── */
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const FE = path.join(WURZEL, 'frontend', 'js', 'qc-auswertung.js'), SP = B('generated/rechenkerne/qc-auswertung.js');
ok(fs.existsSync(SP) && sha(FE) === sha(SP), 'qc-auswertung.js im Backend == frontend/js/qc-auswertung.js (Spiegel, Prüfsumme)');
for (const d of ['qc-score-weg.js', 'mietpotenzial-kern.js', 'schwellen.js', 'lage-profil.js']) ok(sha(path.join(WURZEL, 'frontend', 'js', d)) === sha(B('generated/rechenkerne/' + d)), d + ' gespiegelt');
ok(sha(path.join(WURZEL, 'frontend', 'js', 'data', 'kappungsgrenzen.json')) === sha(B('generated/rechenkerne/kappungsgrenzen.json')), 'kappungsgrenzen.json gespiegelt');
const QA_HTML = fs.readFileSync(path.join(WURZEL, 'frontend', 'quickcheck-app.html'), 'utf8');
['QcAuswertung.knkSaetze(', 'QcAuswertung.ekAuto(', 'QcAuswertung.mietpotenzial(', 'QcAuswertung.score(', 'QcAuswertung.kpCf0(', 'QcAuswertung.prosCons(',
  'QcAuswertung.urteilDaten(', 'QcAuswertung.urteil(', 'QcAuswertung.bewertung(', 'QcAuswertung.bewertungHtml('].forEach((f) => ok(QA_HTML.indexOf(f) >= 0, 'Quick-Check der App ruft ' + f + ')'));
ok(/<script src="js\/qc-auswertung\.js\?v=[A-Za-z0-9._-]+"><\/script>/.test(QA_HTML) && QA_HTML.indexOf('qc-auswertung.js?v=') < QA_HTML.indexOf('window._qcKnkPct = function'), 'quickcheck-app.html lädt qc-auswertung.js vor dem ersten Gebrauch');
ok(QA_HTML.indexOf('function _qcVglAusMs') < 0 && QA_HTML.indexOf('pros.push(`Bruttomietrendite') < 0 && QA_HTML.indexOf("var WORTE = {") < 0
  && QA_HTML.indexOf('const zk = (lbl, v, art, satz)') < 0, 'keine zweite Rechnung mehr inline (Vergleichsmiete, Dafür/Dagegen, Urteilsworte, Zielkaufpreis-Karten)');

/* ── 2 · die vier gemessenen Fälle ── */
const T = await rpc('tools/list');
const eintrag = (T.result.tools || []).find((t) => t.name === 'quickcheck_auswertung');
for (const f of REF.faelle) {
  const res = await ruf('quickcheck_auswertung', argumente(f.inputs));
  const e = res && res.structuredContent;
  if (!ok(e && e.ok === true && e.art === 'quickcheck', f.name + ': Auswertung gerechnet')) { console.log(JSON.stringify(res).slice(0, 400)); continue; }
  ok(e.ersteinschaetzung.score === f.score, f.name + ': Score ' + e.ersteinschaetzung.score + ' == App ' + f.score);
  const ist = norm(kartentext(e)), soll = norm(f.text);
  const p = ersterUnterschied(ist, soll);
  ok(p < 0, f.name + ': alle Wörter und Zahlen der Karte == App (' + soll.length + ' Zeichen)'
    + (p >= 0 ? '\n        MCP: …' + ist.slice(Math.max(0, p - 60), p + 60) + '\n        App: …' + soll.slice(Math.max(0, p - 60), p + 60) : ''));
  const zs = e.pruefsteine.find((x) => x.art === 'zustand');
  if (f.inputs.zustand) ok(!!zs && zs.punkte > 0, f.name + ': Zustand und Modernisierung mit ' + (zs && zs.punkte) + ' von 20 Punkten');
  else ok(!zs && e.entfaellt.some((x) => /Zustand und Modernisierung/.test(x)), f.name + ': ohne Zustand entfällt die Zeile (qc-fix-1) und es steht dabei');
  ok(eintrag && schemaFehler(eintrag.outputSchema, e).length === 0, f.name + ': structuredContent passt zum outputSchema');
  ok(/Ersteinschätzung/.test(res.content[0].text) && /\| Prüfstein \|/.test(res.content[0].text) && /\| Teilscore \|/.test(res.content[0].text), f.name + ': Text-Rückfall mit Tabellen');
  ok(typeof e.so_sagen === 'string' && e.so_sagen.length < 400 && !/[–;|*]/.test(e.so_sagen), f.name + ': so_sagen sprechbar (' + e.so_sagen.slice(0, 70) + ' …)');
}
/* Gegenproben */
{
  const f = REF.faelle[3], e = (await ruf('quickcheck_auswertung', argumente(f.inputs))).structuredContent;
  ok(norm(kartentext(e)) !== norm(f.text.replace('408.000', '409.000')), 'Gegenprobe: verfälschter App-Text fällt auf');
  const e2 = (await ruf('quickcheck_auswertung', Object.assign(argumente(REF.faelle[1].inputs), { zustand: 'gut' }))).structuredContent;
  ok(norm(kartentext(e2)) !== norm(REF.faelle[1].text) && e2.pruefsteine.some((x) => x.art === 'zustand'), 'Gegenprobe: mit Zustand erscheint die Zeile, der Text weicht ab');
}

/* ── 3 · Rückfrage statt Annahme ── */
{
  const basis = argumente(REF.faelle[0].inputs);
  const ohne = (k) => { const a = Object.assign({}, basis); delete a[k]; return a; };
  for (const k of ['hausgeld_monat', 'nicht_umlagefaehig_prozent', 'kaufpreis', 'plz', 'wohnflaeche']) {
    const r = await ruf('quickcheck_auswertung', ohne(k)), e = r.structuredContent || {};
    ok(e.ok === false && e.rueckfrage === true && (e.fehlt || []).indexOf(k) >= 0 && !e.kennzahlen, 'ohne ' + k + ': Rückfrage, nichts gerechnet');
  }
  const j = Object.assign(ohne('nicht_umlagefaehig_prozent'), { nicht_umlagefaehig_jahr: 984 });
  ok(((await ruf('quickcheck_auswertung', j)).structuredContent || {}).ok === true, 'nicht umlagefähig in Euro im Jahr statt Prozent wird angenommen');
}

/* ── 4 · Anbindung ── */
{
  ok(!!eintrag && eintrag.outputSchema && eintrag._meta && eintrag._meta.ui && eintrag._meta.ui.resourceUri === QC.UI_URI, 'tools/list: outputSchema und eigene Ansicht ' + QC.UI_URI);
  ok(eintrag && Object.keys(eintrag.inputSchema.properties).length >= 25 && eintrag.inputSchema.properties.hausgeld_monat && eintrag.inputSchema.properties.beleihung, 'Eingaben wie im Quick-Check (' + (eintrag ? Object.keys(eintrag.inputSchema.properties).length : 0) + ' Felder)');
  const ub = (T.result.tools || []).find((t) => t.name === 'quickcheck_uebernehmen');
  ok(!!ub && ub._meta && ub._meta.ui && !ub._meta.ui.resourceUri, 'quickcheck_uebernehmen bleibt (ohne eigene Ansicht)');
  const RL = await rpc('resources/list');
  ok((RL.result.resources || []).some((r) => r.uri === QC.UI_URI && r.mimeType === 'text/html;profile=mcp-app'), 'resources/list führt die Ansicht');
  const RR = await rpc('resources/read', { uri: QC.UI_URI });
  const html = RR.result && RR.result.contents && RR.result.contents[0].text;
  ok(!!html && htmlFehler(html).length === 0, 'Ansicht ohne externe Quellen, Fremdmarke und Gedankenstrich' + (html ? ' ' + htmlFehler(html).join(', ') : ''));
  ok(!!html && /data-maske/.test(html) && /data-gross/.test(html) && /Escape/.test(html) && /quickcheck_auswertung/.test(html) && /quickcheck_uebernehmen/.test(html), 'Ansicht: Annahmen ändern, Großansicht mit Esc, Werkzeugaufrufe');
  ok(htmlFehler('<script src="https://x.invalid/a.js"></script>').length > 0, 'Gegenprobe: Fremdskript wird erkannt');
  const POOLalt = POOL._q; let schrieb = 0;
  POOL._q = async (sql) => { if (/^\s*(INSERT\s+INTO\s+objects|UPDATE\s+objects)\b/i.test(sql)) schrieb++; return { rowCount: 0, rows: [] }; };   /* Protokoll darf schreiben, ein Objekt nicht */
  const e = (await ruf('quickcheck_auswertung', argumente(REF.faelle[0].inputs))).structuredContent;
  const u = (await ruf('quickcheck_uebernehmen', e.uebernehmen_argumente)).structuredContent || {};
  POOL._q = POOLalt;
  ok(u.nicht_ausgefuehrt === true && (u.rueckfrage === true || u.bestaetigung_noetig === true) && schrieb === 0, 'Übernehmen ohne Bestätigung: Rückfrage (Einmal-Bestätigung), kein Objekt geschrieben') || console.log('        ' + JSON.stringify(u).slice(0, 300) + ' schrieb ' + schrieb);
}

/* ── 5 · v7330 · Leerstand aus der Mieterliste des eigenen Objekts (objekt_id): Bestand, Neuvermietung leer, zusammen ── */
{
  const basisDeps = { profil: async () => PROFIL, bauzins: async () => null, ags: async (plz) => REF.ags[plz] || null,
    mietspiegel: async (uid, q) => REF.mietspiegel[q.ags] || null, faktorOhne: async () => null, objektVerkehrswert: async () => ({ gefunden: true, vw: null }) };
  const W = { quelle: 'mietleiter', bestand: { ist_monat: 3660, zulaessig_monat: 3723, flaeche_m2: 446, wohnungen: 7 },
    leer: [{ nr: '5', wfl_m2: 72, satz_qm: 8.34, monat: 600.48 }], bremse_gilt: false, alle_neu_monat: 4500 };
  const a = Object.assign(argumente(REF.faelle[0].inputs), { objekt_id: '93800b77-99c1-4764-9123-dd90343c22fa' });
  QC._setzeDeps(Object.assign({}, basisDeps, { mietenObjekt: async () => null }));
  const ohne = (await ruf('quickcheck_auswertung', a)).structuredContent;
  QC._setzeDeps(Object.assign({}, basisDeps, { mietenObjekt: async () => W }));
  const r = await ruf('quickcheck_auswertung', a), mit = r.structuredContent;
  QC._setzeDeps(Object.assign({}, basisDeps));
  const ref = (await ruf('quickcheck_auswertung', a)).structuredContent;
  ok(JSON.stringify([ohne.mietpotenzial, ohne.zielkaufpreis, ohne.teilscores, ohne.ersteinschaetzung.score]) === JSON.stringify([ref.mietpotenzial, ref.zielkaufpreis, ref.teilscores, ref.ersteinschaetzung.score]),
    'v7330 Objekt ohne leere Wohnung (mietenObjekt null): Mietpotenzial, Zielkaufpreis, Teilscores, Score unverändert');
  const t = mit && mit.mietpotenzial && mit.mietpotenzial.teile;
  ok(!!t && t.bestand.plus_monat === 63 && t.neuvermietung_leer.monat === 600.48 && t.gesamt.plus_monat > 600, 'v7330 mit leerer Wohnung: teile Bestand +63, leer 600,48, zusammen ' + (t && t.gesamt.plus_monat));
  ok(!!mit && schemaFehler(eintrag.outputSchema, mit).length === 0 && /\| Neuvermietung leer \|/.test(r.content[0].text), 'v7330 passt zum outputSchema, Tabelle Bestand, Neuvermietung leer, zusammen im Text');
  ok(!ref.mietpotenzial || !ref.mietpotenzial.teile, 'v7330 Gegenprobe: ohne Mieterliste kein teile');
  /* v7350 · nach „Neu rechnen“ (Nettokaltmiete mit der leeren Wohnung, 3.660 + 600,48) zeigte die Zeile Bestand · in 3 Jahren 4.323 statt 3.723 € */
  QC._setzeDeps(Object.assign({}, basisDeps, { mietenObjekt: async () => W }));
  const rN = await ruf('quickcheck_auswertung', Object.assign({}, a, { nettokaltmiete_monat: 4260.48 })), tN = rN.structuredContent.mietpotenzial && rN.structuredContent.mietpotenzial.teile;
  ok(!!tN && Math.round(tN.bestand.in_drei_jahren_monat) === 3723 && Math.round(tN.neuvermietung_leer.monat) === 600 && Math.round(tN.gesamt.in_drei_jahren_monat) === 4323
    && Math.round(t.bestand.in_drei_jahren_monat) === 3723, 'v7350 Tabelle vor und nach „Neu rechnen“: Bestand 3.723, leer 600, zusammen 4.323 € ' + (tN && [tN.bestand.in_drei_jahren_monat, tN.gesamt.in_drei_jahren_monat]));
  ok(/\| Bestand \| 3\.660 € \| 3\.723 € \| \+63 € \|/.test(rN.content[0].text) && /\| Zusammen \| 4\.260 € \| 4\.323 € \|/.test(rN.content[0].text), 'v7350 Text-Tabelle: Bestand 3.660 → 3.723, zusammen 4.260 → 4.323');
  ok(!!tN && Math.round(tN.gesamt.heute_monat + tN.bestand.plus_monat) === 4323 && Math.round(tN.bestand.in_drei_jahren_monat) !== 4323, 'v7350 Gegenprobe: die alte Formel (Miete heute plus Erhöhung) ergäbe 4.323 €');
  /* v7350 · Baulasten aus der Baulastenauskunft des Vorgangs (erfundene Musterdaten) */
  const BL = [{ art: 'Abstandsflächenbaulast', blatt: '11/1', rolle: 'belastet', schwere: 'mittel', schwer: false, inhalt: 'Streifen an der Ostgrenze freihalten.', datei: 'Datei 9 (Baulastenauskunft)' },
    { art: 'Zufahrtsbaulast', blatt: '22/1', rolle: 'belastet', schwere: 'hoch', schwer: true, flurstueck_belastet: '100', flurstueck_beguenstigt: '101', inhalt: 'Zufahrt für [Name 1] quer über das Grundstück.', datei: 'Datei 9 (Baulastenauskunft)' }];
  const aV = Object.assign(argumente(REF.faelle[0].inputs), { einlesen_vorgang: '11111111-2222-4333-8444-555555555555' });
  QC._setzeDeps(Object.assign({}, basisDeps, { mietenVorgang: async () => null, baulastenVorgang: async () => ({ liste: BL, schwer: 1 }) }));
  const rB = await ruf('quickcheck_auswertung', aV), eB = rB.structuredContent;
  QC._setzeDeps(Object.assign({}, basisDeps, { mietenVorgang: async () => null, baulastenVorgang: async () => null }));
  const eO = (await ruf('quickcheck_auswertung', aV)).structuredContent;
  QC._setzeDeps(Object.assign({}, basisDeps));
  ok(!!eB.baulasten && eB.baulasten.length === 2 && eB.baulasten[0].schwer === true && /aus der Baulastenauskunft, Datei 9/.test(eB.baulasten[0].herkunft)
    && /Baulast schwer: Zufahrtsbaulast \(Blatt 22\/1\), belastet dieses Grundstück/.test(rB.content[0].text) && /\[Name 1\]/.test(rB.content[0].text),
    'v7350 Baulasten im Quick-Check: schwere zuerst, „Baulast schwer“, Herkunft aus der Baulastenauskunft, Platzhalter unverändert') || console.log('        ' + JSON.stringify(eB.baulasten).slice(0, 300) + ' | ' + (rB.content[0].text.match(/Baulasten[^]*?\n\n/) || [''])[0].slice(0, 300));
  ok(schemaFehler(eintrag.outputSchema, eB).length === 0 && JSON.stringify([eB.ersteinschaetzung.score, eB.dagegen, eB.zielkaufpreis]) === JSON.stringify([eO.ersteinschaetzung.score, eO.dagegen, eO.zielkaufpreis]),
    'v7350 Baulasten rechnen nicht mit (Score, Dagegen, Zielkaufpreis gleich), outputSchema passt');
  ok(!eO.baulasten && !/Baulast/.test((await ruf('quickcheck_auswertung', argumente(REF.faelle[0].inputs))).content[0].text), 'v7350 Gegenprobe: ohne Baulastenauskunft keine Baulast im Ergebnis');
}

/* ── 6 · v7340 · Connector-Zielkaufpreis == App-Zielkaufpreis am selben Eingabesatz ──
   Die App belegt die Lageklasse immer vor (Objekt → Standard des Lageprofils → B, quickcheck-app.html vorbelegen) und liest das
   Ziel mit lage-profil.js (fehlende Klasse = Vorgabe). Der Connector rechnete ohne Argument lageklasse mit dem Rückfall 6 %.
   App-Seite hier: die ECHTE lage-profil.js im vm (localStorage = Lageprofil des Kontos) liefert das Ziel, dann dieselbe Kette
   wie quickcheck-app.html (prosCons → urteilDaten → urteil → bewertung) mit den Zwischenständen des Connector-Laufs. */
{
  const vm = require('node:vm');
  const LP_SRC = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'lage-profil.js'), 'utf8');
  const appLP = (lage) => {
    const sp = lage ? { dp_lage_profil: JSON.stringify(lage) } : {};
    const w = { localStorage: { getItem: (k) => (k in sp ? sp[k] : null), setItem() {} }, addEventListener() {}, dispatchEvent() {}, CustomEvent: function () {} };
    w.window = w; vm.runInNewContext(LP_SRC, w); return w.DealPilotLageProfil;
  };
  const OA = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'object-actions.js'), 'utf8');
  ok(/var k = \(LP && LP\.standard && LP\.standard\(\)\) \|\| 'B';/.test(QA_HTML) && /lageklasse:'qc_lageklasse'/.test(OA),
    'v7340 App belegt die Lageklasse vor: Objekt (OBJ2QC lageklasse) → Standard des Lageprofils → B');
  const appLk = (objLk, lage) => objLk || (appLP(lage).standard() || 'B');
  const QAK = require(B('services/rechenkerne.js')).qcKerne().QcAuswertung;
  const fang = {};
  ['prosCons', 'urteilDaten', 'bewertung'].forEach((f) => {
    const o = QAK[f];
    if (!o.__v7340) { QAK[f] = function () { fang[f] = Array.prototype.slice.call(arguments); return o.apply(this, arguments); }; QAK[f].__v7340 = o; }
  });
  /* App-Kette mit dem Ziel der App, aus den Zwischenständen des letzten Connector-Laufs */
  const appZiel = (zb, lk) => {
    const [kpi, oPC] = fang.prosCons, [sc, i, k2, oD] = fang.urteilDaten, oB = fang.bewertung[5];
    const pc = QAK.prosCons(kpi, Object.assign({}, oPC, { zielBmr: zb, lageklasse: lk }));
    const iA = Object.assign({}, i, { lageklasse: lk });
    const D = QAK.urteilDaten(sc, iA, k2, Object.assign({}, oD, { zielBmr: zb }));
    const Bz = QAK.bewertung(sc, iA, QAK.urteil(D, pc.cons), pc.pros, pc.cons, Object.assign({}, oB, { D: D, zielBmr: zb }));
    return Bz.ziel ? { k: Bz.ziel.karten.map((c) => c.betrag), z2: Bz.ziel.zweite ? Bz.ziel.zweite.betrag : null } : null;
  };
  const conZiel = (e) => e.zielkaufpreis ? { k: e.zielkaufpreis.karten.map((c) => c.betrag), z2: e.zielkaufpreis.zweite_stufe ? e.zielkaufpreis.zweite_stufe.betrag : null } : null;
  const basisDeps = { bauzins: async () => null, ags: async (plz) => REF.ags[plz] || null, mietspiegel: async (uid, q) => REF.mietspiegel[q.ags] || null, faktorOhne: async () => null };
  const ID = '93800b77-99c1-4764-9123-dd90343c22fa';
  const FAELLE = [
    ['Lageprofil 3,75/5/7 ohne Standard', PROFIL.lage, null, 5, 'vorgabe'],
    ['kein Lageprofil gespeichert', null, null, 5, 'vorgabe'],
    ['Standard des Profils C', Object.assign({}, PROFIL.lage, { standard: 'C' }), null, 7, 'profil_standard'],
    ['Objekt mit Lageklasse A', PROFIL.lage, 'A', 3.75, 'objekt'],
    ['B-Ziel im Profil geleert (App: Rückfall 6 %)', { klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: null }, C: { ziel_bmr: 7 } } }, null, 6, 'vorgabe']
  ];
  for (const fi of [3, 0]) {
    const f = REF.faelle[fi];
    const args = argumente(f.inputs); delete args.lageklasse;   /* so ruft Claude meist: ohne Lageklasse */
    for (const [name, lage, objLk, sollPct, sollLkQ] of FAELLE) {
      QC._setzeDeps(Object.assign({}, basisDeps, { profil: async () => Object.assign({}, PROFIL, { lage: lage }),
        objektVerkehrswert: async () => ({ gefunden: true, objektnummer: '2026-0001', vw: null, lageklasse: objLk }) }));
      const e = (await ruf('quickcheck_auswertung', objLk ? Object.assign({}, args, { objekt_id: ID }) : args)).structuredContent;
      const lk = appLk(objLk, lage), zb = appLP(lage).zielBmr(lk);
      const app = appZiel(zb, lk), con = conZiel(e);
      const zr = e && e.zielrendite;
      ok(!!zr && zr.pct === (zb == null ? 6 : zb) && (zb == null ? 6 : zb) === sollPct && zr.lageklasse === lk && zr.lageklasse_herkunft === sollLkQ,
        'v7340 ' + f.name + ', ' + name + ': Zielrendite Connector ' + (zr && zr.pct) + ' % (' + lk + ', ' + (zr && zr.lageklasse_herkunft) + ') == App ' + (zb == null ? '6 (Rückfall)' : zb) + ' %');
      ok(!!app && JSON.stringify(app) === JSON.stringify(con), 'v7340 ' + f.name + ', ' + name + ': Connector-Zielkaufpreis == App-Zielkaufpreis ' + JSON.stringify(con)
        + (JSON.stringify(app) !== JSON.stringify(con) ? ' App ' + JSON.stringify(app) : ''));
    }
    /* gegen die echte App-Messung (app-referenz.json, Lageklasse B vorbelegt): der Zielkaufpreis-Teil der Karte ohne Argument lageklasse */
    QC._setzeDeps(Object.assign({}, basisDeps, { profil: async () => PROFIL }));
    const e = (await ruf('quickcheck_auswertung', args)).structuredContent;
    const z2 = e.zielkaufpreis.zweite_stufe;
    const zt = norm(e.zielkaufpreis.karten.map((c) => [c.titel, c.wert, c.unter].join(' ')).join(' ') + (z2 ? ' ' + [z2.titel, z2.wert, z2.unter].join(' ') : ''));
    ok(norm(f.text).indexOf(zt) >= 0, 'v7340 ' + f.name + ' ohne lageklasse: Zielkaufpreis-Karte == gemessene App-Karte' + (z2 ? ' (mit Stufe 2 ' + z2.wert + ')' : ''));
    ok(/Zielrendite 5 % brutto: B-Lage/.test(e.zielrendite.text) && e.annahmen.indexOf(e.zielrendite.text) >= 0 && schemaFehler(eintrag.outputSchema, e).length === 0,
      'v7340 ' + f.name + ': Zielrendite mit Herkunft in den Annahmen und im Schema');
    /* Gegenprobe: der alte Weg (kein Ziel, Kern-Rückfall 6 %) weicht von der App ab und fällt auf. Nur im ETW-Fall: im MFH-Fall
       greift die Grenze der Finanzierung (Cashflow null), dort ist das Rendite-Ziel bei 5 % und 6 % nicht die bindende Grenze. */
    if (fi !== 0) continue;
    const alt = appZiel(null, ''), neu = appZiel(5, 'B');
    ok(JSON.stringify(alt) !== JSON.stringify(neu) && JSON.stringify(alt) !== JSON.stringify(conZiel(e)),
      'v7340 Gegenprobe ' + f.name + ': mit dem alten Rückfall 6 % ' + JSON.stringify(alt) + ' != App ' + JSON.stringify(neu));
  }
  /* Ansicht: So gerechnet nennt die Zielrendite */
  const RR = await rpc('resources/read', { uri: QC.UI_URI });
  const html = RR.result && RR.result.contents && RR.result.contents[0].text;
  ok(!!html && /e\.zielrendite && e\.zielrendite\.text/.test(html) && /Zielrendite<\/div>/.test(html) && QC.UI_URI.indexOf('v7340') > 0,
    'v7340 Karte „So gerechnet“ zeigt die Zielrendite mit Herkunft (' + QC.UI_URI + ')');
  QC._setzeDeps(Object.assign({}, basisDeps, { profil: async () => PROFIL }));
}

function schemaFehler(s, x, pfad) {
  pfad = pfad || '$';
  if (!s) return [];
  const typen = s.type == null ? null : [].concat(s.type);
  const ist = x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x === 'number' ? (Number.isInteger(x) ? 'integer' : 'number') : typeof x;
  if (typen && !typen.some((t) => t === ist || (t === 'number' && ist === 'integer'))) return [pfad + ': ' + ist + ' statt ' + typen.join('|')];
  let f = [];
  if (ist === 'object') {
    (s.required || []).forEach((k) => { if (!(k in x)) f.push(pfad + '.' + k + ' fehlt'); });
    Object.keys(s.properties || {}).forEach((k) => { if (x[k] !== undefined) f = f.concat(schemaFehler(s.properties[k], x[k], pfad + '.' + k)); });
  }
  if (ist === 'array' && s.items) x.forEach((e, i) => { f = f.concat(schemaFehler(s.items, e, pfad + '[' + i + ']')); });
  return f;
}
function htmlFehler(h) {
  const f = [];
  if (/<script[^>]+src=/i.test(h)) f.push('externes Skript');
  if (/<link[^>]+href=/i.test(h)) f.push('externes Stylesheet');
  if (/@import|url\(\s*['"]?https?:/i.test(h)) f.push('externe Schrift oder Grafik');
  if (/https?:\/\/(?!www\.w3\.org)/i.test(h)) f.push('externe Adresse');
  if (/claude|anthropic/i.test(h)) f.push('Fremdmarke');
  if (/–/.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) f.push('Gedankenstrich im Text');
  return f;
}

/* ── B · live ── */
if (process.argv.includes('--live')) {
  console.log('B · live gegen Staging');
  const server = process.env.STAGING || 'root@116.203.214.11';
  if (server !== 'root@116.203.214.11') ok(false, '--live nur gegen Staging (116.203.214.11)');
  else {
    const code = 'const REF = ' + JSON.stringify(REF) + ';\n' + fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-quickcheck-pruefen.live.cjs'), 'utf8');
    const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const aus = String(r.stdout || '') + String(r.stderr || '');
    aus.split('\n').forEach((z) => {
      if (/^OK /.test(z)) ok(true, z.slice(3)); else if (/^ROT /.test(z)) ok(false, z.slice(4)); else if (/^INFO /.test(z)) console.log('  ..  ' + z.slice(5));
    });
    if (!/^ENDE/m.test(aus)) console.log(aus.slice(-1500));
    ok(/^ENDE/m.test(aus), 'Live-Lauf vollständig');
  }
}
console.log('\n' + (n - fehler) + ' von ' + n + ' Punkten grün' + (fehler ? ', ' + fehler + ' ROT' : ''));
process.exit(fehler ? 1 : 0);
