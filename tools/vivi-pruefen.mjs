#!/usr/bin/env node
/* tools/vivi-pruefen.mjs — v3950/v3951 · ViVi-Anbindung (Pakete V1 bis V3, V5, V4 als Entwurf), ohne Netz, ohne Datenbank, ohne Token
 *
 * Prueft gegen die ECHTE Spezifikation Dateien/Architektur/vivi/vivi-openapi-v1.json (ViVi API v1.5.0) und die
 * ECHTEN Dateien des Repos. Statt ViVi antwortet eine Attrappe, die jede Anfrage gegen die Schemas der
 * Spezifikation prueft (Pflichtfelder, nur bekannte Felder, Typen, Wertelisten) und Antworten nach den
 * Resource-Schemas baut.
 *
 *   A  Abbildung DealPilot -> ViVi an Demo-Faellen: jede Nutzlast passt zum Request-Schema, Objekttyp nach Tabelle,
 *      ETW eine Einheit, Prozente -> Betraege, "3.5" bleibt 3,5, kein Kontakt, keine IBAN, Platzhalter-Namen
 *   B  Nebenkosten-Vorauszahlung: Backend nkVorschlag() == Frontend DpNkVorauszahlung.vorschlag(), Summe = UL / 12
 *   C  Nur GET und POST: services/vivi/ und routes/vivi.js, Client-Schnittstelle, gesperrte Pfade, Gegenprobe
 *   D  Einmal anlegen: Ende zu Ende gegen die Attrappe, zweites Anlegen 409, Fortsetzen nach 429 und nach
 *      verlorener Antwort legt nichts doppelt an
 *   E  Lesen ViVi -> DealPilot: Rundweg Feld fuer Feld, jedes gelesene ViVi-Feld steht im Resource-Schema,
 *      jedes Ziel-Feld gibt es in DealPilot (index.html, FIELDS, Einheiten-Felder)
 *   F  Anfragebremse: hoechstens 50 je Minute, 429 bricht ab, keine Wiederholung
 *   G  Takt viviAbruf unter taktSperre (Schluessel 11)
 *   H  Frontend: _vivi und nk_vorauszahlung in FIELDS, Hinweis Zeichen fuer Zeichen, eigenes Merkattribut,
 *      Ausgrauen und lokal Ueberschreiben an einem nachgebauten Formular, Gegenproben
 *   I  Token: nie im Protokoll, nie in einer Antwort, nie im Code, nie in .env-Vorlagen
 *   J  Kundentext ohne Gedankenstrich und Semikolon
 *   K  v3951 Testbetrieb: Musteranschrift und Platzhalter vorgegeben, solange vivi Vorschau-Funktion ist, Anschrift wird
 *      dann nicht zurueckgelesen, Gegenprobe ohne Testbetrieb
 *   V5 v3951 Unterlagen-Abgleich: vivi_abweichung an den echten Dateien dokument-import.js + vivi-felder.js, nie
 *      vorgehakt, Hinweis Zeichen fuer Zeichen, Entscheidung gemerkt, lokal festlegen ohne Netz, Gegenproben
 *   R  v3953 Echte Antworten aus dem Testkonto (tools/vivi-antworten/): Rundweg, gelesene Felder, was ViVi selbst setzt,
 *      Steueruebersicht als Objekt
 *   V4 v4020 Steuer: Lesepfade nur GET in der Spezifikation, Zielspalten in tax_records, Zeilenbereiche, Einstellung,
 *      Abruf je Jahr vom Kaufjahr bis heute an einer Attrappe mit den echten Antworten, Einstellung aus fragt ViVi nicht
 *   T  v4020 Steuerjahre im Browser (js/vivi-steuer-abgleich.js, Kern jahrAbgleich) an den echten Antworten 23.11.2026:
 *      Kategorien abwaehlbar, erklaerte/beschiedene/festgeschriebene Jahre nie automatisch, keine Doppelung (Betrag und
 *      Datum), laufendes Jahr nur ansehen, Schaetzung nie automatisch ersetzt, Einsteiger ohne Angebot, Gegenproben
 *
 * Aufruf: node tools/vivi-pruefen.mjs [--zeigen]   (--zeigen druckt die Nutzlast je Demo-Fall)
 * RC=0 sauber, RC=1 rot.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(WURZEL, rel);
/* v5370f6 · Windows-Checkout (autocrlf) liefert CRLF, die Funktions-Regexe (leiste, aktionen) erwarten LF.
   AB1/AB9/AC1/AC2/AC10 waren deshalb nur unter Windows rot, die App war richtig. */
const lf = (s) => s.split('\r\n').join('\n');
const lies = (rel) => lf(fs.readFileSync(P(rel), 'utf8'));
const ZEIGEN = process.argv.includes('--zeigen');

let rot = 0, gruen = 0;
const ok = (b, t) => { if (b) { gruen++; console.log('  ok  ' + t); } else { rot++; console.log('  ROT ' + t); } return b; };
const kopf = (t) => console.log('\n' + t);

/* pruefer-rot-1207 · Die Spezifikation liegt NICHT im Repo (untracked im Hauptverzeichnis, aus dem ViVi-Konto). In jedem
   Worktree brach der Prüfer deshalb mit ENOENT ab und galt als „rot“ (wissen 30.11., Funktionstest 05.12., v6530),
   der Code war richtig: mit der Datei 430 Punkte grün. Jetzt: erst der eigene Baum, dann das Hauptverzeichnis des
   Repos (git --git-common-dir), sonst eine klare Meldung statt eines Stacktraces. */
const SPEC_REL = 'Dateien/Architektur/vivi/vivi-openapi-v1.json';
function specPfad() {
  if (fs.existsSync(P(SPEC_REL))) return P(SPEC_REL);
  try {
    const gemeinsam = require('node:child_process').execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: WURZEL, encoding: 'utf8' }).trim();
    const haupt = path.join(path.resolve(WURZEL, gemeinsam), '..', SPEC_REL);
    if (fs.existsSync(haupt)) return haupt;
  } catch (e) { /* kein git */ }
  return null;
}
const SPEC_DATEI = specPfad();
if (!SPEC_DATEI) { console.log('ROT ViVi-Spezifikation ' + SPEC_REL + ' fehlt (weder hier noch im Hauptverzeichnis des Repos). Sie liegt nicht im Repo, aus dem ViVi-Konto holen.'); process.exit(1); }
if (SPEC_DATEI !== P(SPEC_REL)) console.log('Spezifikation aus dem Hauptverzeichnis: ' + SPEC_DATEI);
const SPEC = JSON.parse(lf(fs.readFileSync(SPEC_DATEI, 'utf8')));
const mapping = require(P('backend/src/services/vivi/viviMapping.js'));
const viviClient = require(P('backend/src/services/vivi/viviClient.js'));
const dienst = require(P('backend/src/services/vivi/viviDienst.js'));
const steuerEntwurf = require(P('backend/src/services/vivi/viviSteuer.js'));   /* v3951 · V4 als Entwurf */
/* v3951 · Testbetrieb (Musteranschrift) ist in den Teilen A bis J aus, damit sie die echte Abbildung pruefen. Teil K schaltet ihn an. */
const setzeDeps = (d) => dienst._setzeDeps(Object.assign({ testbetrieb: async () => false, zugang: async () => true }, d));   /* v4360 · zugang: Plan-Merkmal vivi im Takt */

/* ── Schema-Werkzeug ─────────────────────────────────────────────────── */
function deref(s) { let n = 0; while (s && s.$ref && n++ < 10) s = SPEC.components.schemas[s.$ref.split('/').pop()]; return s; }
function operation(methode, pfad) { const o = SPEC.paths[pfad]; return o && o[methode.toLowerCase()]; }
function rumpfSchema(methode, pfad) { const op = operation(methode, pfad); return op && op.requestBody ? deref(op.requestBody.content['application/json'].schema) : null; }
function typen(s) { return Array.isArray(s.type) ? s.type : (s.type ? [s.type] : []); }
/* Prueft wert gegen schema, liefert Liste der Befunde (leer = passt). Unbekannte Felder sind ein Befund. */
function pruefeSchema(wert, schema, wo) {
  const f = [];
  schema = deref(schema);
  if (!schema) return f;
  if (schema.anyOf) { if (!schema.anyOf.some((s) => !pruefeSchema(wert, s, wo).length)) f.push(wo + ': passt zu keiner anyOf-Form'); return f; }
  const T = typen(schema);
  if (wert === null) { if (T.length && !T.includes('null')) f.push(wo + ': null nicht erlaubt'); return f; }
  const passt = (t) => (t === 'string' && typeof wert === 'string') || (t === 'number' && typeof wert === 'number' && isFinite(wert))
    || (t === 'integer' && Number.isInteger(wert)) || (t === 'boolean' && typeof wert === 'boolean')
    || (t === 'array' && Array.isArray(wert)) || (t === 'object' && wert && typeof wert === 'object' && !Array.isArray(wert));
  if (T.length && !T.some(passt)) { f.push(wo + ': Typ ' + JSON.stringify(T) + ' erwartet, ist ' + typeof wert + ' (' + JSON.stringify(wert) + ')'); return f; }
  if (schema.enum && !schema.enum.map(String).includes(String(wert))) f.push(wo + ': ' + JSON.stringify(wert) + ' nicht in ' + JSON.stringify(schema.enum));
  if (typeof wert === 'number') {
    if (schema.minimum != null && wert < schema.minimum) f.push(wo + ': unter ' + schema.minimum);
    if (schema.maximum != null && wert > schema.maximum) f.push(wo + ': über ' + schema.maximum);
  }
  if (typeof wert === 'string' && schema.maxLength != null && wert.length > schema.maxLength) f.push(wo + ': länger als ' + schema.maxLength);
  if (typeof wert === 'string' && schema.format === 'date-time' && !/^\d{4}-\d{2}-\d{2}/.test(wert)) f.push(wo + ': kein Datum YYYY-MM-DD');
  if (Array.isArray(wert) && schema.items) wert.forEach((x, i) => f.push(...pruefeSchema(x, schema.items, wo + '[' + i + ']')));
  if (wert && typeof wert === 'object' && !Array.isArray(wert) && schema.properties) {
    (schema.required || []).forEach((k) => { if (!(k in wert)) f.push(wo + ': Pflichtfeld ' + k + ' fehlt'); });
    Object.keys(wert).forEach((k) => {
      if (!(k in schema.properties)) f.push(wo + ': Feld ' + k + ' gibt es in der Spezifikation nicht');
      else f.push(...pruefeSchema(wert[k], schema.properties[k], wo + '.' + k));
    });
  }
  return f;
}
function pfadVorlage(methode, pfad) {
  for (const v of Object.keys(SPEC.paths)) {
    const re = new RegExp('^' + v.replace(/\{[^}]+\}/g, '[^/]+') + '$');
    if (re.test(pfad) && operation(methode, v)) return v;
  }
  return null;
}

/* ── Demo-Faelle (eingefroren aus tools/flow-berechnen-faelle.json, Stammdaten erfunden) ─────────── */
const FLOW = JSON.parse(lies('tools/flow-berechnen-faelle.json')).faelle;
const DEMO = ['2026-1157', '2026-1158', '2026-001', '2026-1006', '2026-1041', '2026-1053', '2026-1055'];   /* v3965 · 2026-1051 gestrichen (Marcel 22.11.2026) */
function faelle() {
  const aus = [];
  DEMO.forEach((nr, i) => {
    const q = FLOW['demo-konto:' + nr];
    if (!q) return;
    const d = JSON.parse(JSON.stringify(q.d));
    /* Musteranschrift, nie eine echte (Regel: echte Namen und Strassen nie ins Repo, nie in ein Fremdsystem) */
    Object.assign(d, { str: 'Musterstraße', hnr: String(10 + i), ort: 'Musterstadt', plz: /^\d{5}$/.test(String(d.plz || '')) ? String(d.plz) : '33602',
      wirtschaftlicher_uebergang: '2024-0' + (1 + (i % 8)) + '-01', baujahr: String(1960 + i * 5), d1_auszahl: '0' + (1 + (i % 8)) + '.2024', bank_inst: 'Musterbank' });
    if (d.d2 && Number(String(d.d2).replace(',', '.')) > 0) d.d2_auszahl = '0' + (1 + (i % 8)) + '.2024';
    const art = String(d.objart || '').toUpperCase();
    if (art === 'MFH' || art === 'GESCH') {
      /* erfundene Einheiten aus Gesamtflaeche und Miete, eine davon leer */
      const n = art === 'GESCH' ? 3 : (nr === '2026-1051' ? 12 : 4);
      const wfl = Number(String(d.wfl || 400).replace(',', '.')) || 400;
      const nkm = Number(String(d.nkm || 2000).replace(',', '.')) || 2000;
      d._mfh = { einheiten: Array.from({ length: n }, (_, k) => ({
        nr: String(k + 1), lage: ['EG links', 'EG rechts', '1. OG links', '1. OG rechts'][k % 4], art: art === 'GESCH' && k === 0 ? 'gewerbe' : 'wohnen',
        wfl: String(Math.round(wfl / n * 10) / 10).replace('.', ','), status: k === n - 1 ? 'leer' : 'vermietet',
        ist: k === n - 1 ? '' : String(Math.round(nkm / (n - 1))), mv_art: k === 1 ? 'staffel' : 'unbefristet', mv_beginn: '2019-0' + (1 + k % 9) + '-01',
        mv_kaution: String(Math.round(nkm / (n - 1)) * 3), stellplatz_miete: k === 0 ? '45' : '', nk_vorauszahlung: k === 2 ? '180' : ''
      })) };
    } else {
      d.mv_beginn = '2020-05-01'; d.mv_kaution = '2400'; d.mv_art = 'index'; d.ze_stp_monat = '40'; d.etage = art === 'ETW' ? '2' : '';
    }
    aus.push({ nr: nr, d: d });
  });
  /* Sonderfall: Mietername vorhanden, Zins mit Dezimalpunkt "3.5", Nebenkosten nur im Monatsfeld */
  aus.push({ nr: 'name-und-punkt', d: { objart: 'ETW', str: 'Musterweg', hnr: '1a', plz: '12345', ort: 'Musterstadt', kp: '250.000', wirtschaftlicher_uebergang: '2025-03-01',
    wfl: '68,5', etage: '0', nkm: '820', mv_mieter: 'Erika Beispiel', mv_beginn: '2021-07-01', umlagef: '210',
    makler_p: '3,57', gest_p: '6,5', notar_p: '1,5', gba_p: '0,5', ji_p: '0', d1: '200000', d1z: '3.5', d1t: '2', d1_bindj: '10', d1_auszahl: '03.2025',
    darlehen_weitere: JSON.stringify([{ bez: 'KfW 261', betrag: 30000, zins: 1.9, tilg: 3, bindj: 10 }]) } });
  /* v3965 · ZFH, beide Einheiten leer (wie 2026-1006): die automatische Einheit wird einmal per PATCH benannt */
  aus.push({ nr: 'zfh-leer', d: { objart: 'ZFH', str: 'Musterweg', hnr: '2', plz: '12345', ort: 'Musterstadt', kp: '350000', wirtschaftlicher_uebergang: '2026-08-12',
    d1: '280000', d1z: '3,5', d1t: '2', d1_bindj: '10', d1_auszahl: '08.2026',
    _mfh: { einheiten: [{ nr: '1', lage: 'EG / OG', wfl: '141,7', status: 'leer' }, { nr: '2', lage: 'DG', wfl: '103,38', status: 'leer' }] } } });
  return aus;
}
const FAELLE = faelle();

/* ═══ A · DealPilot -> ViVi ═══════════════════════════════════════════════ */
kopf('A  Abbildung DealPilot -> ViVi gegen die Request-Schemas (' + FAELLE.length + ' Fälle)');
ok(FAELLE.length >= 9, 'acht Demo-Objekte aus dem Bauplan plus Sonderfall vorhanden (' + FAELLE.length + ')');
const TYPTABELLE = { ETW: 'apartment', EFH: 'single_family_house', DHH: 'single_family_house', RH: 'single_family_house', ZFH: 'multi_family_house', MFH: 'multi_family_house', BUERO: 'commercial', GESCH: 'commercial', HOTEL: 'commercial', GEW: 'commercial', GRST: 'land', GAR: 'other' };
const typEnum = rumpfSchema('POST', '/projects').properties.type.enum;
ok(Object.values(TYPTABELLE).every((t) => typEnum.includes(t)) && JSON.stringify(mapping.OBJEKTTYP) === JSON.stringify(Object.assign({}, TYPTABELLE)), 'Objekttyp-Tabelle wie im Bauplan, alle Werte in der Werteliste der Spezifikation');
let schemaFehler = [];
for (const fa of FAELLE) {
  const plan = mapping.nachVivi(fa.d, {});
  const art = String(fa.d.objart).toUpperCase();
  if (!ok(plan.ok, fa.nr + ' (' + art + '): alle ViVi-Pflichtangaben vorhanden' + (plan.ok ? '' : ': ' + plan.fehlt.map((x) => x.text).join(', ')))) continue;
  schemaFehler.push(...pruefeSchema(plan.projekt, rumpfSchema('POST', '/projects'), fa.nr + ' POST /projects'));
  plan.einheiten.forEach((e) => {
    if (e.miete) schemaFehler.push(...pruefeSchema(Object.assign({ unit_id: 'unt_x' }, e.miete), rumpfSchema('POST', '/projects/{project}/rental-units'), fa.nr + ' rental-units ' + e.name));
    else schemaFehler.push(...pruefeSchema(e.einheit, rumpfSchema('POST', '/projects/{project}/units'), fa.nr + ' units ' + e.name));
  });
  plan.darlehen.forEach((x) => schemaFehler.push(...pruefeSchema(x.body, rumpfSchema('POST', '/projects/{project}/financings'), fa.nr + ' financings ' + x.schluessel)));
  if (ZEIGEN) console.log(JSON.stringify({ fall: fa.nr, projekt: plan.projekt, einheiten: plan.einheiten, darlehen: plan.darlehen }, null, 1));
  ok(plan.projekt.type === (TYPTABELLE[art] || 'other'), fa.nr + ': Objekttyp ' + art + ' -> ' + plan.projekt.type);
  if (!fa.d._mfh) ok(plan.einheiten.length === 1 && plan.projekt.units === 1, fa.nr + ': ohne Einheitenliste genau eine Einheit (nicht das Feld einheiten)');
  else ok(plan.einheiten.length === fa.d._mfh.einheiten.length, fa.nr + ': ' + plan.einheiten.length + ' Einheiten wie in _mfh, leere ohne Mietverhältnis (' + plan.einheiten.filter((e) => !e.miete).length + ')');
  const txt = JSON.stringify({ p: plan.projekt, e: plan.einheiten, d: plan.darlehen });
  ok(!/iban|tenant_email|tenant_phone|tenant_date_of_birth|tenant_alt_/i.test(txt), fa.nr + ': keine IBAN, keine Kontaktdaten in der Nutzlast');
}
{
  /* Gegenproben des Schema-Werkzeugs: ein erfundenes Feld, ein fehlendes Pflichtfeld, ein Wert ausserhalb der Werteliste */
  const p0 = mapping.nachVivi(FAELLE[0].d, {}).projekt;
  const S0 = rumpfSchema('POST', '/projects');
  ok(pruefeSchema(Object.assign({}, p0, { tenant_iban: 'DE00' }), S0, 'x').length > 0, 'Gegenprobe rot: erfundenes Feld tenant_iban');
  const ohne = Object.assign({}, p0); delete ohne.purchase_date;
  ok(pruefeSchema(ohne, S0, 'x').some((x) => /Pflichtfeld purchase_date/.test(x)), 'Gegenprobe rot: Pflichtfeld purchase_date fehlt');
  ok(pruefeSchema(Object.assign({}, p0, { type: 'house' }), S0, 'x').length > 0 && pruefeSchema(Object.assign({}, p0, { purchase_price: '250000' }), S0, 'x').length > 0, 'Gegenprobe rot: Objektart außerhalb der Werteliste, Kaufpreis als Text');
}
ok(!schemaFehler.length, 'jede Nutzlast passt zum Request-Schema der Spezifikation' + (schemaFehler.length ? ':\n        ' + schemaFehler.slice(0, 12).join('\n        ') : ''));
{
  const s = FAELLE.find((x) => x.nr === 'name-und-punkt');
  const plan = mapping.nachVivi(s.d, {});
  const d1 = plan.darlehen.find((x) => x.schluessel === 'd1').body;
  ok(d1.interest_rate === 3.5, 'Zins "3.5" bleibt 3,5 (nicht 35)');
  ok(plan.projekt.purchase_price === 250000, 'Kaufpreis "250.000" -> 250000');
  ok(plan.projekt.broker === 8925 && plan.projekt.real_estate_transfer_tax === 16250 && plan.projekt.notary === 3750 && plan.projekt.land_register === 1250 && !('other_costs' in plan.projekt),
    'Prozente -> Beträge: Makler 3,57 % = 8.925, GrESt 16.250, Notar 3.750, Grundbuch 1.250, Sonstige 0 % nicht gesendet');
  const m = plan.einheiten[0].miete;
  ok(m.tenant_first_name === 'Erika' && m.tenant_last_name === 'Beispiel', 'vorhandener Mietername wird geteilt (Vorname, Nachname)');
  ok(m.unit_floor === 'EG' && m.unit_square_meters === 68.5, 'Etage 0 -> "EG", Fläche 68,5 -> 68.5');
  ok(m.monthly_utility_costs === 210, 'Nebenkosten ohne Bewirtschaftungsposten aus umlagef (210 €/Monat)');
  const mp = mapping.nachVivi(s.d, { platzhalterNamen: true }).einheiten[0].miete;
  ok(mp.tenant_first_name === 'Mieter' && mp.tenant_last_name === 'Wohnung', 'Platzhalter-Wahl ersetzt den Namen ("Mieter Wohnung")');
  ok(plan.darlehen.length === 2 && plan.darlehen[1].body.name === 'KfW 261' && plan.darlehen[1].body.financing_type === 'parallel', 'weiteres Darlehen aus darlehen_weitere als parallel');
  const leer = mapping.nachVivi({ objart: 'MFH', kp: '1', str: 'a', hnr: '1', plz: '1234', ort: 'x' }, {});
  ok(!leer.ok && leer.fehlt.some((x) => x.feld === 'plz') && leer.fehlt.some((x) => x.feld === 'wirtschaftlicher_uebergang'), 'fehlende Pflichtangaben werden genannt (PLZ vierstellig, Übergang fehlt), kein Anlegen');
  const ohneName = mapping.nachVivi(FAELLE[0].d, {}).einheiten.find((e) => e.miete);
  ok(ohneName && ohneName.miete.tenant_first_name === 'Mieter', 'ohne Mieternamen steht ein Platzhalter');
}

/* ═══ B · Nebenkosten-Vorauszahlung ══════════════════════════════════════ */
kopf('B  Nebenkosten-Vorauszahlung: Backend und Frontend rechnen gleich');
function frontendModul(rel, extra) {
  const ctx = { console, setTimeout: () => 0, clearTimeout: () => {}, Event: function () {}, CustomEvent: function () {}, MutationObserver: function () { this.observe = () => {}; }, WeakSet };
  ctx.window = ctx;
  ctx.document = Object.assign({ readyState: 'complete', addEventListener: () => {}, getElementById: () => null, querySelectorAll: () => [], body: {}, head: { appendChild: () => {} }, createElement: () => ({ style: {} }) }, (extra && extra.document) || {});
  ctx.addEventListener = () => {};
  Object.assign(ctx, (extra && extra.globals) || {});
  vm.createContext(ctx);
  vm.runInContext(lies(rel), ctx, { filename: rel });
  return ctx;
}
const NK = frontendModul('frontend/js/nk-vorauszahlung.js').DpNkVorauszahlung;
let nkGleich = 0, nkVergl = 0;
for (const fa of FAELLE) {
  const idxs = fa.d._mfh ? fa.d._mfh.einheiten.map((_, i) => i) : [null];
  idxs.forEach((i) => { nkVergl++; if (mapping.nkVorschlag(fa.d, i) === NK.vorschlag(fa.d, i)) nkGleich++; });
}
ok(nkVergl >= 15 && nkGleich === nkVergl, 'nkVorschlag (Backend) == DpNkVorauszahlung.vorschlag (Frontend) in ' + nkGleich + ' von ' + nkVergl + ' Einheiten');
{
  const d = { objart: 'MFH', hg_ul: '6000', grundsteuer: '1200', ul_sonst: '0', _mfh: { einheiten: [{ nr: '1', wfl: '60', ist: '500' }, { nr: '2', wfl: '90', ist: '700' }, { nr: '3', wfl: '50', status: 'leer' }] } };
  const v = [0, 1, 2].map((i) => mapping.nkVorschlag(d, i));
  ok(v[0] === 180 && v[1] === 270 && v[2] === 150, 'MFH 7.200 €/Jahr nach Fläche 60/90/50 m²: 180, 270, 150 €/Monat (leere Einheit trägt ihren Anteil)');
  ok(mapping.nkVorschlag({ objart: 'ETW', hg_ul: '1391', grundsteuer: '336' }, null) === 144, 'ETW (1.391 + 336) / 12 = 144 €/Monat');
  ok(mapping.nkVorschlag({ objart: 'ETW' }, null) === null, 'ohne umlagefähige Kosten kein Vorschlag (null, nie 0)');
  const kerne = ['frontend/js/calc.js', 'frontend/js/deal-kpis.js', 'frontend/js/dscr-engine.js', 'frontend/js/dealscore.js', 'frontend/js/score-tiers.js'];
  ok(kerne.every((k) => !lies(k).includes('nk_vorauszahlung')), 'kein Rechenkern liest nk_vorauszahlung (calc, deal-kpis, dscr-engine, dealscore, score-tiers)');
}

/* ═══ C · Nur GET und POST ═══════════════════════════════════════════════ */
kopf('C  Nur GET und POST an ViVi');
const VIVI_DATEIEN = fs.readdirSync(P('backend/src/services/vivi')).filter((f) => f.endsWith('.js')).map((f) => 'backend/src/services/vivi/' + f).concat(['backend/src/routes/vivi.js']);
function nurLesenBefunde(dateien) {
  const f = [];
  for (const [rel, t] of dateien) {
    const ohneKommentar = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    /* v3965 · genau EIN PATCH ist erlaubt: senden('PATCH' …) in viviClient.einheitBeimAnlegen() */
    const ohnePatch = rel.endsWith('viviClient.js') ? ohneKommentar.replace(/function einheitBeimAnlegen\(pfad, rumpf\) \{[\s\S]*?return senden\('PATCH', pfad, null, r\);\r?\n  \}/, '') : ohneKommentar;
    if (rel.endsWith('viviClient.js') && ohnePatch === ohneKommentar) f.push(rel + ': einheitBeimAnlegen() fehlt oder ist verändert');
    if (/['"`](PUT|PATCH|DELETE)['"`]/.test(ohnePatch) && !rel.endsWith('routes/vivi.js')) f.push(rel + ': Methode PUT/PATCH/DELETE als Text');
    if (rel.endsWith('viviDienst.js')) {
      const aufrufe = (ohneKommentar.match(/einheitBeimAnlegen\(/g) || []).length;
      const anl = /async function anlegen\([\s\S]*?\r?\n\}\r?\n/.exec(ohneKommentar);
      if (aufrufe !== 1 || !anl || !/einheitBeimAnlegen\(/.test(anl[0])) f.push(rel + ': einheitBeimAnlegen ' + aufrufe + ' mal, erlaubt genau einmal in anlegen()');
      if (anl && !/!ids\.auto_angepasst/.test(anl[0])) f.push(rel + ': einheitBeimAnlegen ohne Merker auto_angepasst');
    }
    if (rel.endsWith('viviDienst.js')) {
      /* v4037 · Mietänderung anlegen nur in mieterhoehung(), dort nur mit bestaetigt === true */
      /* v4210 · und genau einmal in aenderungenSenden(), das nur anlegen() ruft (Mietverlauf beim einmaligen Anlegen) */
      const ma = (ohneKommentar.match(/mietaenderungAnlegen\(/g) || []).length;
      const mf = /async function mieterhoehung\([\s\S]*?\r?\n\}\r?\n/.exec(ohneKommentar);
      const af = /async function aenderungenSenden\([\s\S]*?\r?\n\}\r?\n/.exec(ohneKommentar);
      const anlA = /async function anlegen\([\s\S]*?\r?\n\}\r?\n/.exec(ohneKommentar);
      const asAufrufe = (ohneKommentar.match(/aenderungenSenden\(/g) || []).length;
      const asInAnlegen = anlA ? (anlA[0].match(/aenderungenSenden\(/g) || []).length : 0;
      if (ma !== 2 || !mf || !/mietaenderungAnlegen\(/.test(mf[0]) || !af || !/mietaenderungAnlegen\(/.test(af[0])) f.push(rel + ': mietaenderungAnlegen ' + ma + ' mal, erlaubt genau einmal in mieterhoehung() und einmal in aenderungenSenden()');
      if (asAufrufe - 1 !== asInAnlegen || asInAnlegen < 1) f.push(rel + ': aenderungenSenden ausserhalb von anlegen() gerufen');
      if (mf && !/opt\.bestaetigt !== true/.test(mf[0])) f.push(rel + ': mieterhoehung ohne Bestätigung');
    }
    if (/method\s*:\s*['"`](?!GET['"`]|POST['"`])/i.test(ohneKommentar.replace(/method\s*:\s*methode/g, ''))) f.push(rel + ': method mit anderem Wert als GET/POST');
    if (/\bfetch\s*\(/.test(ohneKommentar) && !rel.endsWith('viviClient.js')) f.push(rel + ': eigenes fetch ausserhalb von viviClient.js');
    if (/require\(['"](node:)?(https?|axios|node-fetch|undici)['"]\)/.test(ohneKommentar)) f.push(rel + ': eigener HTTP-Weg');
    if (rel.endsWith('routes/vivi.js') && /viviClient/.test(ohneKommentar.replace(/services\/vivi\/viviClient\.js/g, ''))) f.push(rel + ': Route spricht den Client direkt an');
    if (rel.endsWith('viviClient.js')) {
      const m = ohneKommentar.match(/senden\(\s*'([A-Z]+)'/g) || [];
      const meth = m.map((x) => x.replace(/senden\(\s*'|'/g, ''));
      if (meth.filter((x) => x === 'PATCH').length !== 1 || meth.some((x) => x !== 'GET' && x !== 'POST' && x !== 'PATCH')) f.push(rel + ': senden() mit ' + meth.join(','));
      if (!/function get\(/.test(ohneKommentar) || !/function post\(/.test(ohneKommentar)) f.push(rel + ': get/post fehlen');
    }
  }
  return f;
}
const echtDateien = VIVI_DATEIEN.map((r) => [r, lies(r)]);
const befunde = nurLesenBefunde(echtDateien);
ok(!befunde.length, VIVI_DATEIEN.length + ' Dateien: kein PUT, DELETE an ViVi, PATCH nur einmal in einheitBeimAnlegen() aus anlegen(), fetch nur im Client' + (befunde.length ? ': ' + befunde.join(' | ') : ''));
{
  const cl = viviClient.erzeugen('test-token-12345', { fetch: async () => ({ status: 200, json: async () => ({ data: [] }) }) });
  ok(JSON.stringify(Object.keys(cl).sort()) === JSON.stringify(['einheitBeimAnlegen', 'get', 'mietaenderungAnlegen', 'mietaenderungVorschau', 'post', 'zaehler']), 'der Client bietet nur get, post, einheitBeimAnlegen, mietaenderungVorschau/-Anlegen (v4037) und den Zähler');
  /* v4037 · Marcel 23.11.2026: Mietänderung nach ViVi, nur diese zwei Pfade, nur erlaubte Felder */
  let maGesperrt = 0;
  for (const [fn, p] of [['mietaenderungAnlegen', '/projects/prj_1/rental-units/r1/rent-changes/preview'], ['mietaenderungVorschau', '/projects/prj_1/rental-units/r1/rent-changes'], ['mietaenderungAnlegen', '/projects/prj_1/rental-units/r1/end'], ['mietaenderungAnlegen', '/projects/prj_1/rental-units/r1/rent-changes/rch_1'], ['mietaenderungAnlegen', '/projects/prj_1']]) {
    try { await cl[fn](p, { effective_date: '2027-01-01', adjustment_type: 'increase' }); } catch (e) { if (e.code === 'pfad_gesperrt') maGesperrt++; }
  }
  ok(maGesperrt === 5 && operation('POST', '/projects/{project}/rental-units/{rentalUnit}/rent-changes') && operation('POST', '/projects/{project}/rental-units/{rentalUnit}/rent-changes/preview'), 'Mietänderung nur an …/rent-changes und …/rent-changes/preview (5 andere Pfade abgewiesen), beide in der Spezifikation');
  {
    let gesendet = null;
    const cl2 = viviClient.erzeugen('test-token-12345', { fetch: async (u, o) => { gesendet = { u, o }; return { status: 201, json: async () => ({ data: {} }) }; } });
    await cl2.mietaenderungAnlegen('/projects/prj_1/rental-units/r1/rent-changes', { effective_date: '2027-03-01', adjustment_type: 'increase', new_rent: 650, rental_end: '2027-01-01', delete: true });
    const k = gesendet ? Object.keys(JSON.parse(gesendet.o.body)).sort().join(',') : '';
    ok(gesendet && gesendet.o.method === 'POST' && k === 'adjustment_type,effective_date,new_rent', 'Mietänderung sendet POST nur mit erlaubten Feldern (' + k + ')');
  }
  let patchGesperrt = 0;
  for (const p of ['/projects/prj_1', '/projects/prj_1/rental-units/r1', '/projects/prj_1/financings/f1', '/projects/prj_1/units', '/projects/prj_1/units/u1/condition']) {
    try { await cl.einheitBeimAnlegen(p, { identifier: 'x' }); } catch (e) { if (e.code === 'pfad_gesperrt') patchGesperrt++; }
  }
  ok(patchGesperrt === 5 && operation('PATCH', '/projects/{project}/units/{unit}'), 'PATCH nur an /projects/{p}/units/{u} (5 andere Pfade abgewiesen), Pfad steht in der Spezifikation');
  let gesperrt = 0;
  for (const p of ['/projects/prj_1', '/projects/prj_1/rental-units/r1/end', '/projects/prj_1/financings/f1/split', '/rental-payments/1/mark-paid', '/contacts', '/projects/prj_1/rental-units/r1/rent-changes']) {
    try { await cl.post(p, {}); } catch (e) { if (e.code === 'pfad_gesperrt') gesperrt++; }
  }
  ok(gesperrt === 6, 'POST nur an Anlege-Pfade: 6 von 6 andere Pfade abgewiesen (Objekt ändern, Mietende, Aufteilung, bezahlt, Kontakte, Mietänderung)');
  let frei = 0;
  for (const p of ['/projects', '/projects/prj_1/units', '/projects/prj_1/rental-units', '/projects/prj_1/financings']) { try { await cl.post(p, {}); frei++; } catch (e) { /* */ } }
  ok(frei === 4 && viviClient.ANLEGEN_PFADE.length === 4, 'die vier Anlege-Pfade sind offen (Objekt, Einheit, Mietverhältnis, Darlehen)');
  const alle = viviClient.ANLEGEN_PFADE.every((re) => Object.keys(SPEC.paths).some((v) => re.test(v.replace(/\{[^}]+\}/g, 'x1')) && operation('POST', v)));
  ok(alle, 'jeder Anlege-Pfad ist ein POST-Pfad der Spezifikation');
  /* Gegenproben: je eine eingeschmuggelte Methode muss rot werden */
  const proben = [
    ['viviClient.js mit method: PATCH', 'backend/src/services/vivi/viviClient.js', (t) => t.replace("function get(pfad, abfrage) { return senden('GET', pfad, abfrage, null); }", "function get(pfad, abfrage) { return senden('PATCH', pfad, abfrage, null); }")],
    ['viviDienst.js mit eigenem fetch', 'backend/src/services/vivi/viviDienst.js', (t) => t + "\nfetch('https://app.vivi-immo.de/api/v1/projects/1', { method: 'DELETE' });\n"],
    ['viviMapping.js mit method: PUT', 'backend/src/services/vivi/viviMapping.js', (t) => t + "\nconst x = { method: 'PUT' };\n"],
    ['viviDienst.js ruft einheitBeimAnlegen auch im Abruf', 'backend/src/services/vivi/viviDienst.js', (t) => t.replace('try { projekt = (await cl.get(P, q) || {}).data || {}; }', "try { await cl.einheitBeimAnlegen(P + '/units/x', {}); projekt = (await cl.get(P, q) || {}).data || {}; }")],
    ['viviDienst.js legt eine Mietänderung im Abruf an', 'backend/src/services/vivi/viviDienst.js', (t) => t.replace('try { projekt = (await cl.get(P, q) || {}).data || {}; }', "try { await cl.mietaenderungAnlegen(P + '/rental-units/x/rent-changes', {}); projekt = (await cl.get(P, q) || {}).data || {}; }")],
    ['viviDienst.js mieterhoehung ohne Bestätigung', 'backend/src/services/vivi/viviDienst.js', (t) => t.replace("if (!opt.vorschau && opt.bestaetigt !== true) throw", "if (false) throw")],
    ['viviClient.js mit zweitem PATCH', 'backend/src/services/vivi/viviClient.js', (t) => t.replace("function get(pfad, abfrage) { return senden('GET', pfad, abfrage, null); }", "function get(pfad, abfrage) { return senden('GET', pfad, abfrage, null); }\n  function aendern(p, r) { return senden('PATCH', p, null, r); }")]
  ];
  for (const [name, rel, aendern] of proben) {
    const neu = aendern(lies(rel));
    const f = nurLesenBefunde(echtDateien.map(([r, t]) => [r, r === rel ? neu : t]));
    ok(neu !== lies(rel) && f.length > 0, 'Gegenprobe rot: ' + name);
  }
}

/* ═══ Attrappe nach der Spezifikation ════════════════════════════════════ */
function attrappe() {
  const st = { n: 0, projekte: {}, einheiten: {}, miete: {}, darlehen: {}, anfragen: [], posts: 0, stoerung: null, fehler: [] };
  const id = (p) => p + '_' + (++st.n).toString(36).padStart(4, '0');
  const projektRes = (p) => Object.assign({ name: p.name || (p.street + ' ' + p.house_number), description: null, area: null, project_type: 'bestand', planned_sale_date: null, vat_enabled: false,
    externally_managed_from: null, externally_managed_until: null, construction_year: null, real_estate_transfer_tax: null, notary: null, land_register: null, broker: null, other_costs: null },
    p, { units: Object.values(st.einheiten).filter((u) => u._p === p.id).map(einheitRes) });
  const einheitRes = (u) => ({ id: u.id, identifier: u.identifier, unit_type: u.unit_type || 'residential', square_meters: u.square_meters == null ? null : u.square_meters, rooms: null, floor: u.floor == null ? null : u.floor });
  const mieteRes = (r) => { const o = Object.assign({}, r); delete o._p; o.unit = einheitRes(st.einheiten[r.unit_id]); o.occupancy_type = 'rented'; o.is_special = false; o.co_tenants = []; o.amenities = (r.amenities || []).map((a, i) => Object.assign({ id: 'am' + i, vat_rate: null }, a)); return o; };
  const darlRes = (f) => { const o = Object.assign({ status: 'active', is_bullet_loan: false, is_repayment_substitute: false, is_savings_plan: false, initial_repayment: null, fixed_monthly_rate: null, fixed_interest_period: null, share_factor: 1, is_split: false, special_repayments: [], rate_overrides: [], shares: [] }, f); delete o._p; return o; };
  const antwort = (status, daten) => ({ status, json: async () => daten });
  async function holen(url, init) {
    const u = new URL(url);
    const pfad = u.pathname.replace(/^\/api\/v1/, '');
    const m = init.method;
    st.anfragen.push(m + ' ' + pfad);
    const vorlage = pfadVorlage(m, pfad);
    if (!vorlage) { st.fehler.push('Pfad nicht in der Spezifikation: ' + m + ' ' + pfad); return antwort(404, { message: 'nicht in der Spezifikation' }); }
    if (!/^Bearer \S+$/.test((init.headers || {}).Authorization || '')) return antwort(401, { message: 'Unauthenticated.' });
    let rumpf = null;
    if (m === 'PATCH') {
      st.patches = (st.patches || 0) + 1;
      rumpf = init.body ? JSON.parse(init.body) : {};
      const f = pruefeSchema(rumpf, deref(SPEC.components.schemas.UpdateUnitRequest), m + ' ' + vorlage);
      if (f.length) { st.fehler.push(...f); return antwort(422, { message: 'invalid', errors: f }); }
    }
    if (m === 'POST') {
      st.posts++;
      rumpf = init.body ? JSON.parse(init.body) : {};
      const f = pruefeSchema(rumpf, rumpfSchema('POST', vorlage), m + ' ' + vorlage);
      if (f.length) { st.fehler.push(...f); return antwort(422, { message: 'invalid', errors: f }); }
      if (st.stoerung && st.stoerung.nachPosts === st.posts) {
        const art = st.stoerung.art; st.stoerung = null;
        if (art === '429') return antwort(429, { message: 'Too Many Attempts.' });
        if (art === 'verloren') { await verarbeiten(m, pfad, rumpf); throw new Error('socket hang up'); }
      }
    }
    return verarbeiten(m, pfad, rumpf);
  }
  async function verarbeiten(m, pfad, b) {
    let x;
    if (m === 'GET' && pfad === '/accounts') return antwort(200, { data: [{ id: 'acc_1', name: 'Hauptaccount', label: 'Hauptaccount', is_master: true, is_default: true }, { id: 'acc_2', name: 'Muster GmbH', label: 'GmbH', is_master: false, is_default: false }] });
    if (m === 'POST' && pfad === '/projects') {
      const p = Object.assign({}, b, { id: id('prj') }); const n = p.units || 1; delete p.units;
      st.projekte[p.id] = p;
      for (let k = 0; k < n; k++) { const uid = id('unt'); st.einheiten[uid] = { id: uid, _p: p.id, identifier: 'Einheit ' + (k + 1), unit_type: 'residential' }; }
      return antwort(201, { data: projektRes(p) });
    }
    if (m === 'GET' && pfad === '/projects') return antwort(200, { data: Object.values(st.projekte).map(projektRes) });
    if ((x = /^\/projects\/([^/]+)$/.exec(pfad))) { const p = st.projekte[x[1]]; return p ? antwort(200, { data: projektRes(p) }) : antwort(404, {}); }
    if (m === 'PATCH' && (x = /^\/projects\/([^/]+)\/units\/([^/]+)$/.exec(pfad))) {
      const u = st.einheiten[x[2]]; if (!u || u._p !== x[1]) return antwort(404, {});
      Object.assign(u, b); return antwort(200, { data: einheitRes(u) });
    }
    if ((x = /^\/projects\/([^/]+)\/units$/.exec(pfad))) {
      if (!st.projekte[x[1]]) return antwort(404, {});
      if (m === 'GET') return antwort(200, { data: Object.values(st.einheiten).filter((u) => u._p === x[1]).map(einheitRes) });
      const uid = id('unt'); st.einheiten[uid] = Object.assign({ id: uid, _p: x[1] }, b); return antwort(201, { data: einheitRes(st.einheiten[uid]) });
    }
    if ((x = /^\/projects\/([^/]+)\/rental-units$/.exec(pfad))) {
      if (!st.projekte[x[1]]) return antwort(404, {});
      if (m === 'GET') return antwort(200, { data: Object.values(st.miete).filter((r) => r._p === x[1]).map(mieteRes) });
      let uid = b.unit_id;
      if (uid) { const u = st.einheiten[uid]; if (!u || u._p !== x[1]) return antwort(422, { message: 'unit_id' }); if (b.unit_identifier) u.identifier = b.unit_identifier; if (b.unit_square_meters != null) u.square_meters = b.unit_square_meters; if (b.unit_floor) u.floor = b.unit_floor; }
      else { if (!b.unit_identifier || b.unit_square_meters == null) return antwort(422, { message: 'neue Einheit braucht unit_identifier und unit_square_meters' }); uid = id('unt'); st.einheiten[uid] = { id: uid, _p: x[1], identifier: b.unit_identifier, square_meters: b.unit_square_meters, floor: b.unit_floor || null, unit_type: b.unit_type || 'residential' }; }
      /* v4210 · vergangene Vertraege (rental_type past, mit Ende) auf derselben Einheit: nur ueberlappend ist ein Fehler */
      if (b.rental_type === 'past' && !b.rental_end) return antwort(422, { message: 'past ohne rental_end' });
      if (Object.values(st.miete).some((r) => r.unit_id === uid && (!r.rental_end || r.rental_end >= b.rental_start) && (!b.rental_end || b.rental_end >= r.rental_start))) return antwort(422, { message: 'Überschneidung' });
      const rid = id('ren');
      const r = { id: rid, _p: x[1], project_id: x[1], unit_id: uid };
      ['rental_type', 'tenant_first_name', 'tenant_last_name', 'rent', 'monthly_utility_costs', 'rental_start', 'rent_due_day', 'rental_end', 'deposit_amount', 'last_rent_increase', 'contract_type', 'amenities'].forEach((k) => { if (k in b) r[k] = b[k]; });
      st.miete[rid] = r;
      return antwort(201, { data: mieteRes(r) });
    }
    /* v4210 · Mietaenderung mit Stichtag (auch rueckwirkend), gemerkt am Mietverhaeltnis */
    if (m === 'POST' && (x = /^\/projects\/([^/]+)\/rental-units\/([^/]+)\/rent-changes$/.exec(pfad))) {
      const r = st.miete[x[2]]; if (!r || r._p !== x[1]) return antwort(404, {});
      if (r.rental_end && b.effective_date > r.rental_end) return antwort(422, { message: 'Stichtag nach Mietende' });
      (r._aend = r._aend || []).push({ effective_date: b.effective_date, new_rent: b.new_rent, adjustment_type: b.adjustment_type });
      return antwort(201, { data: { id: id('rch'), status: 'active' } });
    }
    if ((x = /^\/projects\/([^/]+)\/financings$/.exec(pfad))) {
      if (!st.projekte[x[1]]) return antwort(404, {});
      if (m === 'GET') return antwort(200, { data: Object.values(st.darlehen).filter((f) => f._p === x[1]).map(darlRes) });
      const fid = 'fin_' + (++st.n); st.darlehen[fid] = Object.assign({ id: fid, _p: x[1], project_id: x[1] }, b); return antwort(201, { data: darlRes(st.darlehen[fid]) });
    }
    if ((x = /^\/projects\/([^/]+)\/financing-schedule$/.exec(pfad))) {
      const L = Object.values(st.darlehen).filter((f) => f._p === x[1]);
      const zeilen = [];
      L.forEach((f) => { let rs = f.financing_amount; const rate = rs * ((f.interest_rate || 0) + (f.initial_repayment || 0)) / 1200; let d = new Date(f.financing_start_date);
        for (let k = 0; k < 24; k++) { const z = rs * (f.interest_rate || 0) / 1200; const t = Math.max(0, rate - z); const nach = rs - t;
          zeilen.push({ date: d.toISOString().slice(0, 10), remaining_debt: rs, interest: z, repayment: t, monthly_rate: rate, remaining_debt_after: nach, is_repayment_substitute: false, savings_rate: 0, savings_balance: 0 }); rs = nach; d = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12); } });
      return antwort(200, { data: zeilen, meta: { months: zeilen.length } });
    }
    return antwort(404, { message: 'Attrappe kennt ' + m + ' ' + pfad + ' nicht' });
  }
  return { holen, st, projektRes, einheitRes, mieteRes, darlRes };
}
function speicherImArbeitsspeicher(objekte) {
  const v = {}, w = {}, prot = [];
  const zeit = { jetzt: Date.now() };
  return {
    prot, v, w, zeit,
    async objektHolen(u, o) { const x = objekte[o]; return x && x.user === u ? { id: o, data: x.data } : null; },
    async verknuepfung(u, o) { return v[o] && v[o].user_id === u ? Object.assign({}, v[o]) : null; },
    async beanspruchen(u, o, acc) {
      if (!v[o]) { v[o] = { object_id: o, user_id: u, vivi_objekt_id: null, vivi_account_id: acc, vivi_ids: {}, herkunft: 'angelegt', anlage_status: 'laeuft', aktualisiert: zeit.jetzt }; return { zeile: Object.assign({}, v[o]), fortsetzen: false }; }
      const z = v[o];
      if (z.user_id === u && z.anlage_status === 'geloescht') { Object.assign(z, { anlage_status: 'laeuft', herkunft: 'angelegt', vivi_objekt_id: null, vivi_ids: {}, letzter_abruf: null, letzter_fehler: null, aktualisiert: zeit.jetzt }); return { zeile: JSON.parse(JSON.stringify(z)), fortsetzen: false }; }   /* v5390t5 */
      if (z.user_id === u && z.herkunft === 'angelegt' && (z.anlage_status === 'abgebrochen' || (z.anlage_status === 'laeuft' && zeit.jetzt - z.aktualisiert > 10 * 60 * 1000))) { z.anlage_status = 'laeuft'; z.aktualisiert = zeit.jetzt; return { zeile: JSON.parse(JSON.stringify(z)), fortsetzen: true }; }
      return null;
    },
    async idsSpeichern(o, ids, pid) { v[o].vivi_ids = JSON.parse(JSON.stringify(ids)); if (pid) v[o].vivi_objekt_id = pid; v[o].aktualisiert = zeit.jetzt; },
    async statusSetzen(o, s, f) { v[o].anlage_status = s; v[o].letzter_fehler = f || null; v[o].aktualisiert = zeit.jetzt; },
    async zuordnen(u, o, pid, acc) { if (v[o] && v[o].user_id === u && v[o].anlage_status === 'geloescht') { Object.assign(v[o], { vivi_objekt_id: pid, vivi_account_id: acc, vivi_ids: {}, herkunft: 'zugeordnet', anlage_status: 'fertig', letzter_fehler: null }); return v[o]; }   /* v5390t5 */
      if (v[o]) return null; v[o] = { object_id: o, user_id: u, vivi_objekt_id: pid, vivi_account_id: acc, vivi_ids: {}, herkunft: 'zugeordnet', anlage_status: 'fertig' }; return v[o]; },
    async verknuepfteViviIds(u) { return Object.values(v).filter((x) => x.user_id === u && x.vivi_objekt_id && x.anlage_status !== 'geloescht').map((x) => String(x.vivi_objekt_id)); },   /* v4430 */
    async loesen(u, o) { if (!v[o] || v[o].user_id !== u) return false; delete v[o]; delete w[o]; return true; },
    async alsGeloeschtMarkieren(u, o, t) { if (!v[o] || v[o].user_id !== u) return false; delete w[o]; v[o].anlage_status = 'geloescht'; v[o].letzter_fehler = t || null; return true; },   /* v5390t5 */
    async werteSchreiben(o, felder, info) { w[o] = []; Object.keys(felder).forEach((k) => w[o].push({ feld: k, jahr: 0, wert: felder[k].wert, vivi_quelle: felder[k].quelle, gelesen_am: new Date(zeit.jetzt).toISOString() }));
      Object.keys(info || {}).forEach((k) => { if (info[k] != null) w[o].push({ feld: '_info.' + k, jahr: 0, wert: info[k], vivi_quelle: null }); }); v[o].letzter_abruf = new Date(zeit.jetzt).toISOString(); },
    async abrufFehler(o, t) { if (v[o]) v[o].letzter_fehler = t; },
    async werteLesen(o) { return w[o] || []; },
    async verknuepfteObjekte(u) { return Object.values(v).filter((x) => x.user_id === u); },
    async faelligeAbrufe() { return Object.values(v).filter((x) => x.anlage_status === 'fertig' && x.vivi_objekt_id).map((x) => ({ object_id: x.object_id, user_id: x.user_id })); },
    async protokoll(e) { prot.push(e); }
  };
}

/* ═══ D · Einmal anlegen ═════════════════════════════════════════════════ */
kopf('D  Einmal anlegen, Ende zu Ende gegen die Attrappe');
const TOKEN = 'vivi-testtoken-NIEMALS-ECHT-7f3a';
const USER = '11111111-1111-4111-8111-111111111111';
const objekte = {};
FAELLE.forEach((fa, i) => { objekte['00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0')] = { user: USER, data: fa.d, nr: fa.nr }; });
const A = attrappe();
const SP = speicherImArbeitsspeicher(objekte);
const tresor = { [USER]: TOKEN };
viviClient._fensterLeeren();
setzeDeps({
  speicher: SP,
  creds: { getSecret: async (u) => tresor[u] || null, getMeta: async (u) => (tresor[u] ? { exists: true, hint: tresor[u].slice(-4) } : { exists: false }), setCredential: async (u, p, s) => { tresor[u] = s; return { exists: true, hint: s.slice(-4) }; }, remove: async (u) => { delete tresor[u]; return { exists: false }; } },
  client: (t, o) => viviClient.erzeugen(t, Object.assign({}, o, { fetch: A.holen, maxWarten: 0 })),
  jetzt: () => SP.zeit.jetzt,
  schlafen: async () => {}
});
const OIDS = Object.keys(objekte);
let alleAngelegt = true;
for (const oid of OIDS) {
  try { const r = await dienst.anlegen(USER, oid, { platzhalter_namen: false }); if (!r.ok) alleAngelegt = false; }
  catch (e) { alleAngelegt = false; console.log('        ' + objekte[oid].nr + ': ' + e.message + (e.details ? ' ' + JSON.stringify(e.details).slice(0, 300) : '')); }
}
ok(alleAngelegt && !A.st.fehler.length, OIDS.length + ' Objekte angelegt, die Attrappe fand keine Abweichung von der Spezifikation' + (A.st.fehler.length ? ': ' + A.st.fehler.slice(0, 5).join(' | ') : ''));
ok(Object.keys(A.st.projekte).length === OIDS.length, 'je Objekt genau ein ViVi-Objekt (' + Object.keys(A.st.projekte).length + ')');
{
  let erwartetE = 0, erwartetM = 0, erwartetD = 0;
  OIDS.forEach((o) => { const p = mapping.nachVivi(objekte[o].data, {}); erwartetE += p.einheiten.length; erwartetM += p.einheiten.reduce((s, e) => s + (e.miete ? 1 : 0) + (e.fruehere ? e.fruehere.length : 0), 0); erwartetD += p.darlehen.length; });   /* v4210 · fruehere Vertraege zaehlen mit */
  ok(Object.keys(A.st.einheiten).length === erwartetE, 'Einheiten in ViVi = Einheiten in DealPilot (' + Object.keys(A.st.einheiten).length + ' von ' + erwartetE + ', die von ViVi selbst angelegte mitgezählt)');
  ok(Object.keys(A.st.miete).length === erwartetM && Object.keys(A.st.darlehen).length === erwartetD, 'Mietverhältnisse ' + Object.keys(A.st.miete).length + '/' + erwartetM + ', Darlehen ' + Object.keys(A.st.darlehen).length + '/' + erwartetD);
  const ohneFlaeche = Object.values(A.st.einheiten).filter((u) => !(u.square_meters > 0) && objekte[Object.keys(SP.v).find((k) => SP.v[k].vivi_objekt_id === u._p)].data._mfh);
  ok(!ohneFlaeche.length, 'jede MFH-Einheit trägt in ViVi ihre Fläche (auch die von ViVi angelegte erste)');
  const patches = A.st.anfragen.filter((a) => a.startsWith('PATCH '));
  const ohneMiete = OIDS.filter((o) => !mapping.nachVivi(objekte[o].data, {}).einheiten.some((e) => e.miete)).length;
  ok(A.st.anfragen.every((a) => /^(GET|POST) /.test(a) || /^PATCH \/projects\/[^/]+\/units\/[^/]+$/.test(a)) && patches.length === ohneMiete && ohneMiete >= 1,
    'die Attrappe sah GET und POST, PATCH nur an die automatische Einheit, genau ' + patches.length + ' mal (Objekte ohne vermietete Einheit: ' + ohneMiete + ')');
  const zl = OIDS.find((o) => objekte[o].nr === 'zfh-leer');
  const zu = Object.values(A.st.einheiten).filter((u) => u._p === SP.v[zl].vivi_objekt_id).map((u) => u.identifier + ':' + u.square_meters).sort().join(' | ');
  ok(zu === 'WE 1 · EG / OG:141.7 | WE 2 · DG:103.38', 'ZFH ohne Mieter: beide Einheiten mit Name und Fläche in ViVi, keine „Einheit 1“ (' + zu + ')');
}
{
  const oid = OIDS[0], postsVorher = A.st.posts;
  let code = null; try { await dienst.anlegen(USER, oid, {}); } catch (e) { code = e.status + ' ' + e.code; }
  ok(code === '409 bereits_angelegt' && A.st.posts === postsVorher, 'zweites Anlegen: 409, kein einziger POST an ViVi');
  SP.v[OIDS[1]].anlage_status = 'laeuft'; SP.v[OIDS[1]].aktualisiert = SP.zeit.jetzt;
  code = null; try { await dienst.anlegen(USER, OIDS[1], {}); } catch (e) { code = e.status + ' ' + e.code; }
  ok(code === '409 laeuft' && A.st.posts === postsVorher, 'gleichzeitiges Anlegen (Zeile läuft): 409, nichts gesendet');
  SP.v[OIDS[1]].anlage_status = 'fertig';
  code = null; try { await dienst.anlegen('22222222-2222-4222-8222-222222222222', oid, {}); } catch (e) { code = e.status; }
  ok(code === 404, 'fremder Nutzer: 404 (Objekt gehört ihm nicht)');
}
/* Fortsetzen nach 429 und nach verlorener Antwort */
for (const [art, nach] of [['429', 3], ['verloren', 2], ['verloren', 1]]) {
  const B = attrappe();
  const objs = { 'aaaaaaaa-0000-4000-8000-000000000001': { user: USER, data: FAELLE.find((x) => x.nr === '2026-1041').d } };
  const S2 = speicherImArbeitsspeicher(objs);
  viviClient._fensterLeeren();
  setzeDeps({ speicher: S2, creds: { getSecret: async () => TOKEN }, client: (t, o) => viviClient.erzeugen(t, Object.assign({}, o, { fetch: B.holen, maxWarten: 0 })), jetzt: () => S2.zeit.jetzt, schlafen: async () => {} });
  const oid = Object.keys(objs)[0];
  B.st.stoerung = { nachPosts: nach, art: art };
  let erst = null; try { await dienst.anlegen(USER, oid, {}); } catch (e) { erst = e; }
  const status1 = S2.v[oid].anlage_status;
  let zweit = null; try { zweit = await dienst.anlegen(USER, oid, {}); } catch (e) { zweit = e; }
  const p = mapping.nachVivi(objs[oid].data, {});
  ok(erst && status1 === 'abgebrochen' && erst.fortsetzbar && zweit && zweit.ok && zweit.fortgesetzt
    && Object.keys(B.st.projekte).length === 1 && Object.keys(B.st.einheiten).length === p.einheiten.length && Object.keys(B.st.miete).length === p.einheiten.filter((e) => e.miete).length && Object.keys(B.st.darlehen).length === p.darlehen.length,
    'Abbruch durch ' + (art === '429' ? '429' : 'verlorene Antwort') + ' beim ' + nach + '. POST: Zeile abgebrochen, Fortsetzen ergänzt, nichts doppelt (' + Object.keys(B.st.projekte).length + ' Objekt, ' + Object.keys(B.st.einheiten).length + ' Einheiten, ' + Object.keys(B.st.miete).length + ' Mietverhältnisse)');
}

/* ═══ E · Lesen ViVi -> DealPilot ════════════════════════════════════════ */
kopf('E  Lesen ViVi -> DealPilot');
setzeDeps({ speicher: SP, creds: { getSecret: async (u) => tresor[u] || null }, client: (t, o) => viviClient.erzeugen(t, Object.assign({}, o, { fetch: A.holen, maxWarten: 0 })), jetzt: () => SP.zeit.jetzt, schlafen: async () => {} });
viviClient._fensterLeeren();
/* Jede Antwort der Attrappe ist selbst gegen das Resource-Schema geprueft */
{
  const f = [];
  Object.values(A.st.projekte).forEach((p) => f.push(...pruefeSchema(A.projektRes(p), SPEC.components.schemas.ProjectResource, 'ProjectResource')));
  Object.values(A.st.miete).forEach((r) => f.push(...pruefeSchema(A.mieteRes(r), SPEC.components.schemas.RentalUnitResource, 'RentalUnitResource').filter((x) => !/Pflichtfeld/.test(x))));
  /* Die Spezifikation fuehrt einige Datumsfelder als reinen string, beschreibt aber null ("null = bis heute"). Die Attrappe liefert null wie ViVi. */
  f.splice(0, f.length, ...f.filter((x) => !/(planned_sale_date|externally_managed_from|externally_managed_until|rental_end|tenant_date_of_birth|maturity_date|repayment_free_until_date|fixed_interest_end_date|financing_end_date|last_rent_increase|deposit_\w+_date): null nicht erlaubt/.test(x)));
  ok(!f.length, 'Antworten der Attrappe passen zu ProjectResource und RentalUnitResource' + (f.length ? ': ' + f.slice(0, 4).join(' | ') : ''));
}
/* Welche ViVi-Felder liest ausVivi? Ueber Proxies gemessen, gegen die Resource-Schemas */
function beobachtet(obj, schema, name, gelesen) {
  const props = deref(schema).properties || {};
  return new Proxy(obj, { get(t, k) { if (typeof k === 'string' && !(k in Object.prototype) && k !== 'toJSON' && k !== 'then') gelesen.push([name, k, k in props]); return t[k]; } });
}
const gelesen = [];
const FIELDS_TEXT = lies('frontend/js/storage.js');
const HTML = lies('frontend/index.html');
const MV_FELDER = (lies('frontend/js/mfh-einheiten.js').match(/var MV_FELDER = \[([\s\S]*?)\];/) || [, ''])[1];
const ID_DA = (id) => new RegExp('id="' + id + '"').test(HTML) && new RegExp("'" + id + "'").test(FIELDS_TEXT);
let rundOk = 0, rundAlle = 0; const rundFehler = [];
for (const oid of OIDS) {
  const d = objekte[oid].data;
  viviClient._fensterLeeren();
  const r = await dienst.abrufen(USER, oid);
  const v = SP.v[oid];
  /* Proxy-Lauf auf denselben Antworten: welche Felder fasst ausVivi an? */
  const pr = A.st.projekte[v.vivi_objekt_id];
  const paket = {
    projekt: beobachtet(A.projektRes(pr), SPEC.components.schemas.ProjectResource, 'ProjectResource', gelesen),
    einheiten: Object.values(A.st.einheiten).filter((u) => u._p === pr.id).map((u) => beobachtet(A.einheitRes(u), SPEC.components.schemas.UnitResource, 'UnitResource', gelesen)),
    mietverhaeltnisse: Object.values(A.st.miete).filter((x) => x._p === pr.id).map((x) => beobachtet(A.mieteRes(x), SPEC.components.schemas.RentalUnitResource, 'RentalUnitResource', gelesen)),
    darlehen: Object.values(A.st.darlehen).filter((x) => x._p === pr.id).map((x) => beobachtet(A.darlRes(x), SPEC.components.schemas.FinancingResource, 'FinancingResource', gelesen)),
    tilgungsplan: { data: [] }
  };
  mapping.ausVivi(paket, { vivi_ids: v.vivi_ids, mitEinheiten: !!d._mfh, objart: d.objart, jetzt: SP.zeit.jetzt });
  /* Rundweg: was hingeschickt wurde, kommt gleich zurueck */
  const F = r.felder, z = mapping.zahl;
  const pruefe = (feld, soll) => {
    /* v4050 · Stammdaten setzt der Abgleich nie: nicht in den Feldern, und weil gleich, auch kein Hinweis */
    if (mapping.istStamm(feld)) { rundAlle++; const an = (r.info.stamm_aenderungen || []).find((x) => x.feld === feld); if (!F[feld] && !an) rundOk++; else rundFehler.push(objekte[oid].nr + ' ' + feld + ': Stammdatum im Abgleich ' + (F[feld] ? 'gesetzt' : 'als Abweichung gemeldet')); return; }
    rundAlle++; const ist = F[feld] && F[feld].wert; const g = (typeof soll === 'number') ? Math.abs(z(ist) - soll) < 0.01 : String(ist) === String(soll); if (g) rundOk++; else rundFehler.push(objekte[oid].nr + ' ' + feld + ': ' + JSON.stringify(ist) + ' statt ' + JSON.stringify(soll)); };
  pruefe('kp', z(d.kp)); pruefe('str', d.str); pruefe('plz', d.plz); pruefe('wirtschaftlicher_uebergang', d.wirtschaftlicher_uebergang);
  if (z(d.makler_p) > 0) pruefe('makler_p', Math.round(z(d.makler_p) * 100) / 100);
  pruefe('d1', z(d.d1)); pruefe('d1z', z(d.d1z)); if (d.d1_type !== 'tilgungsaussetzung') pruefe('d1t', z(d.d1t)); pruefe('bank_inst', d.bank_inst);
  if (d._mfh) {
    d._mfh.einheiten.forEach((e, i) => {
      if (z(e.wfl) > 0) pruefe('einheit.' + i + '.wfl', z(e.wfl));
      pruefe('einheit.' + i + '.status', e.status === 'leer' ? 'leer' : 'vermietet');
      if (e.status !== 'leer') { pruefe('einheit.' + i + '.ist', z(e.ist)); pruefe('einheit.' + i + '.mv_beginn', e.mv_beginn); if (z(e.stellplatz_miete) > 0) pruefe('einheit.' + i + '.stellplatz_miete', z(e.stellplatz_miete)); }
    });
  } else {
    pruefe('wfl', z(d.wfl)); pruefe('nkm', z(d.nkm)); pruefe('mv_beginn', d.mv_beginn); if (d.mv_art) pruefe('mv_art', d.mv_art); if (z(d.ze_stp_monat) > 0) pruefe('ze_stp_monat', z(d.ze_stp_monat));
    if (String(d.objart).toUpperCase() === 'ETW') pruefe('etage', d.etage || '0');
  }
  /* jedes Ziel-Feld gibt es in DealPilot */
  Object.keys(F).forEach((feld) => {
    const m = /^einheit\.\d+\.(\w+)$/.exec(feld);
    const da = m ? (['wfl', 'ist', 'status'].includes(m[1]) || new RegExp("'" + m[1] + "'").test(MV_FELDER)) : ID_DA(feld);
    if (!da) rundFehler.push(objekte[oid].nr + ': Ziel-Feld ' + feld + ' gibt es in DealPilot nicht (index.html/FIELDS bzw. Einheiten-Felder)');
  });
}
ok(!rundFehler.length && rundAlle > 100, 'Rundweg Feld für Feld: ' + rundOk + ' von ' + rundAlle + ' Werten kommen gleich zurück, jedes Ziel-Feld existiert' + (rundFehler.length ? ':\n        ' + rundFehler.slice(0, 10).join('\n        ') : ''));
const unbekannt = [...new Set(gelesen.filter((g) => !g[2]).map((g) => g[0] + '.' + g[1]))];
ok(gelesen.length > 50 && !unbekannt.length, 'ausVivi liest nur Felder aus den Resource-Schemas (' + new Set(gelesen.map((g) => g[0] + '.' + g[1])).size + ' verschiedene)' + (unbekannt.length ? ': unbekannt ' + unbekannt.join(', ') : ''));
{
  /* feste Rate statt Tilgung, Zinsbindung als Datum, Leerstand aus fehlendem Mietverhaeltnis, Restschuld heute */
  const erg = mapping.ausVivi({
    projekt: { id: 'p', street: 'a', purchase_price: 100000 },
    einheiten: [{ id: 'u1', identifier: 'WE 1', unit_type: 'residential', square_meters: 50 }, { id: 'u2', identifier: 'WE 2', unit_type: 'residential', square_meters: 60 }, { id: 'g', identifier: 'Garage', unit_type: 'ancillary' }],
    mietverhaeltnisse: [{ id: 'r1', unit_id: 'u1', rent: 500, rental_start: '2020-01-01', occupancy_type: 'rented' }, { id: 'r0', unit_id: 'u2', rent: 400, rental_start: '2015-01-01', rental_end: '2019-12-31', occupancy_type: 'rented' }],
    darlehen: [{ id: 'f1', financing_amount: 120000, interest_rate: 4, initial_repayment: null, fixed_monthly_rate: 600, fixed_interest_end_date: '2034-01-01', financing_start_date: '2024-01-01', financing_type: 'primary' }],
    tilgungsplan: { data: [{ date: '2026-10-01', remaining_debt_after: 115000 }, { date: '2026-11-01', remaining_debt_after: 114800 }, { date: '2099-01-01', remaining_debt_after: 1 }] }
  }, { vivi_ids: {}, mitEinheiten: true, objart: 'MFH', jetzt: Date.parse('2026-11-22T10:00:00Z') });
  ok(erg.felder.d1t && erg.felder.d1t.wert === 2, 'Tilgung aus fester Rate: 600 × 12 / 120.000 − 4 % = 2 %');
  ok(erg.felder.d1_bindj && erg.felder.d1_bindj.wert === '10', 'Zinsbindung aus Enddatum: 2024 bis 2034 = 10 Jahre');
  ok(erg.felder['einheit.1.status'] && erg.felder['einheit.1.status'].wert === 'leer' && erg.felder['einheit.0.ist'].wert === 500, 'Leerstand aus beendetem Mietverhältnis, Garage (ancillary) ist keine Wohneinheit');
  ok(erg.info.restschuld_heute && erg.info.restschuld_heute.wert === 114800, 'Restschuld heute aus dem Tilgungsplan (Gegenprobe, kein Eingabefeld)');
}
{
  /* Zuordnen: nichts geht an ViVi, nur ein GET */
  const vorher = A.st.anfragen.length, posts = A.st.posts;
  const neuOid = 'bbbbbbbb-0000-4000-8000-000000000009';
  objekte[neuOid] = { user: USER, data: FAELLE[2].d };
  /* v4430 · ein noch nicht verknuepftes ViVi-Objekt (alle Attrappen-Projekte gehoeren schon zu OIDS); vorher lief der Test auf ein vergebenes */
  const pidFrei = String(SP.v[OIDS[2]].vivi_objekt_id), gesichert = SP.v[OIDS[2]]; delete SP.v[OIDS[2]];   /* DealPilot-Seite kurz frei, danach zurueck */
  const r = await dienst.zuordnen(USER, neuOid, pidFrei, null);
  ok(r.ok && A.st.posts === posts && A.st.anfragen.slice(vorher).every((a) => a.startsWith('GET ')), 'Zuordnen eines vorhandenen ViVi-Objekts: nur GET, kein POST');
  viviClient._fensterLeeren();   /* v3966 · der Abruf liest jetzt auch den Mietverlauf je Mietverhaeltnis */
  const w = await dienst.abrufen(USER, neuOid);
  ok(Object.keys(w.felder).length > 0 && !w.felder.kp && !w.felder.wfl && Array.isArray(w.info.stamm_aenderungen), 'zugeordnetes Objekt wird gelesen (Einheiten in ViVi-Reihenfolge), Stammdaten nur als Vergleich (v4050)');
  const l = await dienst.loesen(USER, neuOid);
  SP.v[OIDS[2]] = gesichert;
  ok(l.ok && !SP.v[neuOid] && Object.keys(A.st.projekte).length === OIDS.length && A.st.posts === posts, 'Lösen entfernt nur die DealPilot-Seite, ViVi bleibt unverändert');
  /* v4430 · dasselbe ViVi-Objekt an ein zweites DealPilot-Objekt: 409 vivi_objekt_vergeben, nichts wird geschrieben */
  const pidV = String(SP.v[OIDS[2]] && SP.v[OIDS[2]].vivi_objekt_id), o2 = 'bbbbbbbb-0000-4000-8000-000000000012';
  objekte[o2] = { user: USER, data: FAELLE[2].d };
  let e2 = null; try { await dienst.zuordnen(USER, o2, pidV, null); } catch (e) { e2 = e; }
  ok(e2 && e2.status === 409 && e2.code === 'vivi_objekt_vergeben' && !SP.v[o2], 'zweites DealPilot-Objekt auf dasselbe ViVi-Objekt: 409 vivi_objekt_vergeben (' + (e2 && (e2.status + ' ' + e2.code)) + ')');
  const dq = lies('backend/src/services/vivi/viviDienst.js');
  ok(dq.includes('.indexOf(String(viviObjektId)) >= 0) {') && dq.includes("e.code === '23505'"), 'Zuordnen prüft vorab und fängt den gleichzeitigen Unique-Fehler (23505) als 409');
}

/* ═══ F · Anfragebremse ══════════════════════════════════════════════════ */
kopf('F  Anfragebremse');
{
  viviClient._fensterLeeren();
  let n = 0; let t = 1000;
  const cl = viviClient.erzeugen('bremsen-test-token', { fetch: async () => { n++; return { status: 200, json: async () => ({ data: [] }) }; }, jetzt: () => t, maxWarten: 0 });
  for (let i = 0; i < 50; i++) await cl.get('/accounts');
  let code = null; try { await cl.get('/accounts'); } catch (e) { code = e.code; }
  ok(n === 50 && code === 'bremse_lokal', 'höchstens 50 Anfragen je Minute und Token, die 51. wird nicht gesendet');
  t += 60 * 1000 + 10;
  await cl.get('/accounts');
  ok(n === 51, 'nach Ablauf der Minute geht es weiter');
  let gewartet = 0;
  const cl2 = viviClient.erzeugen('bremsen-test-token', { fetch: async () => { n++; return { status: 200, json: async () => ({}) }; }, jetzt: () => t, schlafen: async (ms) => { gewartet += ms; t += ms; }, maxWarten: 70000 });
  for (let i = 0; i < 50; i++) await cl2.get('/accounts');
  ok(gewartet > 0 && gewartet <= 61000, 'mit Wartezeit (Takt, Anlegen) wartet der Client auf den nächsten freien Platz statt zu überziehen (' + Math.round(gewartet / 1000) + ' s)');
  viviClient._fensterLeeren();
  let m = 0;
  const c3 = viviClient.erzeugen('t429-token-abcdef', { fetch: async () => { m++; return { status: 429, json: async () => ({ message: 'Too Many Attempts.' }) }; } });
  let c1 = null, c2 = null; try { await c3.get('/projects'); } catch (e) { c1 = e.code; } try { await c3.get('/projects'); } catch (e) { c2 = e.code; }
  ok(c1 === 'bremse_429' && c2 === 'bremse_429' && m === 1 && c3.zaehler.bremse429, '429 bricht ab, die nächste Anfrage dieser Runde wird gar nicht mehr gesendet (1 Anfrage)');
  const quelle = lies('backend/src/services/vivi/viviClient.js');
  ok(!/retry|wiederhol\w*\s*\(/i.test(quelle.replace(/\/\*[\s\S]*?\*\//g, '')), 'keine Wiederholungsschleife im Client');
  /* Takt bricht die Runde eines Nutzers bei 429 ab */
  const C = attrappe(); const S3 = speicherImArbeitsspeicher({});
  S3.v['o1'] = { object_id: 'o1', user_id: USER, vivi_objekt_id: 'x', anlage_status: 'fertig', vivi_ids: {} }; S3.v['o2'] = Object.assign({}, S3.v['o1'], { object_id: 'o2' });
  let anfragen = 0;
  setzeDeps({ speicher: Object.assign(S3, { objektHolen: async (u, o) => ({ id: o, data: {} }) }), creds: { getSecret: async () => TOKEN },
    client: (tk, o) => viviClient.erzeugen(tk, Object.assign({}, o, { fetch: async () => { anfragen++; return { status: 429, json: async () => ({}) }; }, maxWarten: 0 })), jetzt: () => Date.now(), schlafen: async () => {} });
  viviClient._fensterLeeren();
  const s = await dienst.taktLauf();
  ok(anfragen === 1 && s.bremse === 1 && s.objekte === 0, 'Takt: 429 beim ersten Objekt beendet die Runde dieses Nutzers (1 Anfrage, zweites Objekt nicht gefragt)');

  /* v4360 · Herabstufung: ohne Plan-Merkmal vivi liest der Takt nichts, Verknuepfung bleibt; beim Hochstufen geht es weiter */
  const S5 = speicherImArbeitsspeicher({});
  S5.v['o1'] = { object_id: 'o1', user_id: USER, vivi_objekt_id: 'x', anlage_status: 'fertig', vivi_ids: {} };
  let anf5 = 0, darfZ = false;
  setzeDeps({ speicher: Object.assign(S5, { objektHolen: async (u, o) => ({ id: o, data: {} }) }), creds: { getSecret: async () => TOKEN }, zugang: async () => darfZ,
    client: (tk, o) => viviClient.erzeugen(tk, Object.assign({}, o, { fetch: async () => { anf5++; return { status: 429, json: async () => ({}) }; }, maxWarten: 0 })), jetzt: () => Date.now(), schlafen: async () => {} });
  viviClient._fensterLeeren();
  const s5 = await dienst.taktLauf();
  ok(anf5 === 0 && s5.angehalten === 1 && s5.nutzer === 0, 'Takt: ohne Plan-Merkmal vivi (Starter/Free) keine einzige Anfrage, Nutzer als angehalten gezählt');
  ok(S5.v['o1'] && S5.v['o1'].anlage_status === 'fertig', 'Takt: angehaltene Verknüpfung bleibt bestehen');
  darfZ = true; viviClient._fensterLeeren();
  const s6 = await dienst.taktLauf();
  ok(anf5 >= 1 && s6.angehalten === 0, 'Takt: nach dem Hochstufen wird wieder gelesen (Gegenprobe)');
  const qD = lies('backend/src/services/vivi/viviDienst.js');
  ok(qD.includes("zugang: function (userId) { return require('./viviZugang').darf"), 'Takt fragt viviZugang.darf je Nutzer (dieselbe Entscheidung wie die Route)');
  ok(/Abgleich angehalten/.test(lies('frontend/js/vivi-zugang.js')), 'Hinweis „Abgleich angehalten“ im Upgrade-Hinweis');
}

/* ═══ G · Takt ═══════════════════════════════════════════════════════════ */
kopf('G  Takt viviAbruf');
{
  const ts = require(P('backend/src/utils/taktSperre.js'));
  ok(ts.SCHLUESSEL.viviAbruf === 11, 'SCHLUESSEL viviAbruf = 11 in utils/taktSperre.js');
  const q = lies('backend/src/services/vivi/viviDienst.js');
  ok(/const _viviAbruf = _ts\.takt\('viviAbruf'/.test(q) && /setInterval\(_viviAbruf,/.test(q), 'setInterval(_viviAbruf) läuft unter _ts.takt(\'viviAbruf\')');
  ok(/require\('\.\/services\/vivi\/viviDienst'\)\.starteTakt\(\)/.test(lies('backend/src/index.js')), 'index.js startet den Takt');
}

/* ═══ H · Frontend ═══════════════════════════════════════════════════════ */
kopf('H  Frontend: Felder, Hinweis, Ausgrauen');
{
  const fieldsBlock = (function () { const a = FIELDS_TEXT.indexOf('var FIELDS = ['); if (a < 0) return ''; const r = FIELDS_TEXT.slice(a + 14); const e = r.search(/\n(var|function|const|let) /); return e < 0 ? r : r.slice(0, e); })();   /* bis zur naechsten Deklaration am Zeilenanfang */
  ok(/'_vivi'/.test(fieldsBlock) && /'nk_vorauszahlung'/.test(fieldsBlock), "storage.js FIELDS führt '_vivi' und 'nk_vorauszahlung' (sonst fallen sie beim Speichern lautlos weg)");
  ok(/id="_vivi"/.test(HTML) && /id="nk_vorauszahlung"/.test(HTML), 'index.html: verstecktes Feld _vivi und Eingabe nk_vorauszahlung');
  const dz = lies('frontend/js/data/detailgrad-zuordnung.js');
  const z = {}; vm.runInNewContext(dz, { window: z });
  const s2 = z.DpDetailgradZuordnung.reiter.s2;
  ok(s2['2'].felder.includes('nk_vorauszahlung') && !s2['1'].felder.includes('nk_vorauszahlung'), 'nk_vorauszahlung ab Detailgrad Fortgeschritten (nicht Einsteiger)');
  ok(/f\('nk_vorauszahlung'/.test(lies('frontend/js/mfh-einheiten.js')), 'MFH: je Wohnung das Feld nk_vorauszahlung im Wohnungsfenster');
  const vf = lies('frontend/js/vivi-felder.js');
  ok(vf.includes("var HINWEIS = 'Verknüpft mit ViVi, der Wert kommt aus ViVi, Änderungen bitte in ViVi.';"), 'Hinweis Zeichen für Zeichen: „Verknüpft mit ViVi, der Wert kommt aus ViVi, Änderungen bitte in ViVi.“');
  const ohneK = vf.replace(/\/\*[\s\S]*?\*\//g, '');
  ok(/data-vivi-ro/.test(ohneK) && !/data-mff-ro/.test(ohneK) && !/mff-gesperrt/.test(ohneK), 'eigenes Merkattribut data-vivi-ro, kein data-mff-ro und keine mff-Klasse (mfh-felder.js bleibt unberührt)');
  ok(!/["'`]\/vivi\//.test(ohneK), 'vivi-felder.js spricht nicht mit dem Backend (das tut nur vivi.js hinter DpViviZugang.frei)');
  ok(/DpViviZugang\.frei\(\)/.test(lies('frontend/js/vivi.js')), 'vivi.js fragt DpViviZugang.frei() (v4350, Plan-Merkmal)');

  /* Nachgebautes Formular: setzen, sperren, eigen, loesen */
  function feldbau() {
    const els = {};
    function mk(id, tag, wert) {
      const attrs = {}; const cls = new Set();
      const el = { id, tagName: tag || 'INPUT', value: wert || '', readOnly: false, title: '', placeholder: '',
        classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
        setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => (k in attrs ? attrs[k] : null), hasAttribute: (k) => k in attrs, removeAttribute: (k) => { delete attrs[k]; },
        dispatchEvent: () => true, insertAdjacentElement: () => {}, focus: () => {} };
      el.parentNode = { querySelector: () => null, querySelectorAll: () => [] };
      els[id] = el; return el;
    }
    mk('kp', 'INPUT', '400000'); mk('wfl', 'INPUT', '80'); mk('mv_art', 'SELECT', ''); mk('_vivi', 'INPUT', ''); mk('nkm', 'INPUT', '700');
    const doc = { createElement: (tag) => mk('neu' + Object.keys(els).length, String(tag).toUpperCase()), getElementById: (id) => els[id] || null, querySelectorAll: (s) => (/vivi-verknuepft/.test(s) ? Object.values(els).filter((e) => e.classList.contains('vivi-verknuepft') || e.classList.contains('vivi-eigen')) : []) };
    return { els, doc };
  }
  function lauf(quelle) {
    const fb = feldbau();
    const ctx = frontendModul('frontend/js/vivi-felder.js', { document: fb.doc });
    if (quelle) vm.runInContext(quelle.replace('if (window.DpViviFelder) return;', ''), ctx);
    return { F: ctx.DpViviFelder, els: fb.els };
  }
  const stand = { verknuepft: true, letzter_abruf: '2026-11-22T13:05:00Z', felder: { kp: { wert: 465000 }, wfl: { wert: 82.5 }, mv_art: { wert: 'index' } }, info: {} };
  let t = lauf();
  const geaendert = t.F.setzen(stand);
  const kp = t.els.kp, wfl = t.els.wfl, sel = t.els.mv_art;
  ok(geaendert && kp.value === '465000' && wfl.value === '82,5' && sel.value === 'index', 'ViVi-Werte kommen ins Formular (465000, 82,5 im deutschen Format, Select)');
  ok(kp.readOnly && kp.classList.contains('vivi-verknuepft') && kp.getAttribute('data-vivi-ro') === '0' && kp.title.indexOf(t.F.HINWEIS) === 0 && /Stand \d\d\.\d\d\.2026/.test(kp.title), 'Feld gesperrt: readOnly, Klasse, eigenes Merkattribut, Hinweis mit Stand im title');
  ok(sel.getAttribute('tabindex') === '-1' && sel.classList.contains('vivi-verknuepft'), 'Select gesperrt (tabindex -1, pointer-events über die Klasse)');
  ok(t.els.nkm.readOnly === false && !t.els.nkm.classList.contains('vivi-verknuepft'), 'nicht verknüpftes Feld bleibt frei');
  const v = JSON.parse(t.els._vivi.value);
  ok(v.verknuepft && v.felder.kp === 465000, '_vivi im Objekt: Spiegel der ViVi-Werte');
  /* eigene Angabe: der Kunde hat kp lokal festgelegt */
  t.els._vivi.value = JSON.stringify({ verknuepft: true, felder: {}, eigen: { kp: '455000' } });
  kp.value = '455000';
  t.F.setzen(stand);
  ok(kp.value === '455000' && !kp.readOnly && kp.classList.contains('vivi-eigen') && /ViVi führt 465000/.test(kp.title), 'lokal überschrieben: Wert bleibt, Feld frei, Hinweis nennt den ViVi-Wert, nichts geht nach ViVi');
  t.F.setzen({ verknuepft: false });
  ok(!wfl.readOnly && !wfl.classList.contains('vivi-verknuepft') && wfl.getAttribute('data-vivi-ro') === null && t.els._vivi.value === '', 'Verknüpfung gelöst: alte Sperre zurück (readOnly wie vorher), _vivi leer');
  /* Gegenprobe: anderer Hinweistext bzw. fremdes Merkattribut */
  const quelle = lies('frontend/js/vivi-felder.js');
  t = lauf(quelle.replace("'Verknüpft mit ViVi, der Wert kommt aus ViVi, Änderungen bitte in ViVi.'", "'Kommt aus ViVi'"));
  t.F.setzen(stand);
  ok(t.els.kp.title.indexOf('Verknüpft mit ViVi, der Wert kommt aus ViVi, Änderungen bitte in ViVi.') !== 0, 'Gegenprobe rot: geänderter Hinweistext fällt auf');
  t = lauf(quelle.split("'data-vivi-ro'").join("'data-mff-ro'"));
  t.F.setzen(stand);
  ok(t.els.kp.getAttribute('data-vivi-ro') === null, 'Gegenprobe rot: fremdes Merkattribut fällt auf');
}

/* ═══ I · Token ══════════════════════════════════════════════════════════ */
kopf('I  Token');
{
  const alles = JSON.stringify(SP.prot) + JSON.stringify(SP.v) + JSON.stringify(SP.w);
  ok(SP.prot.length > 10 && !alles.includes(TOKEN) && !alles.includes(TOKEN.slice(0, 12)), 'Token nie im Protokoll, nie in der Verknüpfung, nie in vivi_werte (' + SP.prot.length + ' Protokolleinträge)');
  setzeDeps({ speicher: SP, creds: { getSecret: async () => TOKEN, getMeta: async () => ({ exists: true, hint: TOKEN.slice(-4) }) }, client: (tk, o) => viviClient.erzeugen(tk, Object.assign({}, o, { fetch: async () => ({ status: 401, json: async () => ({ message: 'Unauthenticated.' }) }), maxWarten: 0 })), jetzt: () => Date.now(), schlafen: async () => {} });
  let msg = ''; try { await dienst.probe(USER); } catch (e) { msg = e.message + JSON.stringify(e); }
  const meta = JSON.stringify(await dienst.verbindungMeta(USER));
  ok(msg && !msg.includes(TOKEN) && /401/.test(msg) && !meta.includes(TOKEN.slice(0, -4)), 'Fehler 401 und Verbindungsstatus nennen den Token nicht (nur die letzten vier Zeichen)');
  const grepToken = [...VIVI_DATEIEN, 'frontend/js/vivi.js', 'frontend/js/vivi-felder.js'].filter((r) => /Bearer\s+[A-Za-z0-9]{16,}|VIVI_TOKEN|process\.env\.VIVI/.test(lies(r)));
  ok(!grepToken.length, 'kein Token im Code, keine VIVI_TOKEN-Umgebungsvariable' + (grepToken.length ? ': ' + grepToken.join(', ') : ''));
  const envs = ['.env.example', 'backend/.env.example'].filter((f) => fs.existsSync(P(f)) && /VIVI/i.test(lies(f)));
  ok(!envs.length, 'keine ViVi-Zeile in den .env-Vorlagen');
  const r = lies('backend/src/routes/vivi.js');
  ok(/router\.use\(viviZugang\.sperre\(\)\)/.test(r) && !/credentials\/reveal|reveal/.test(r), 'Route hinter viviZugang.sperre() (v4350, ab Investor), kein Anzeigen des Tokens');
}

/* ═══ J · Kundentext ═════════════════════════════════════════════════════ */
kopf('J  Kundentext ohne Gedankenstrich und Semikolon');
{
  const texte = [];
  FAELLE.forEach((fa) => { const p = mapping.nachVivi(fa.d, { platzhalterNamen: true }); texte.push(...p.hinweise, ...p.fehlt.map((x) => x.text), ...p.vorschau.map((x) => x.feld + ' ' + x.wert + ' ' + x.notiz)); });
  texte.push(...mapping.nachVivi({ objart: 'XYZ' }, {}).fehlt.map((x) => x.text), ...mapping.nachVivi({ objart: 'XYZ' }, {}).hinweise);
  const schlecht = texte.filter((x) => /[–—;]/.test(x));
  ok(texte.length > 50 && !schlecht.length, texte.length + ' Texte der Vorschau ohne – — ;' + (schlecht.length ? ': ' + schlecht.slice(0, 3).join(' | ') : ''));
  const datei = ['frontend/js/vivi.js', 'frontend/js/vivi-felder.js', 'frontend/js/nk-vorauszahlung.js', 'backend/src/services/vivi/viviDienst.js', 'backend/src/services/vivi/viviClient.js',
    'frontend/js/vivi-steuer-abgleich.js', 'backend/src/services/vivi/viviSteuer.js', 'backend/src/routes/vivi.js'];   /* v4020 · Steuerjahre */
  const funde = [];
  datei.forEach((rel) => {
    const t = lies(rel).replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((z) => !/^\s*\/\//.test(z)).join('\n');
    const re = /'((?:[^'\\\n]|\\.)*)'/g; let m;
    while ((m = re.exec(t))) {
      const s = m[1];
      if (!/[A-Za-zÄÖÜäöüß]{3,} [A-Za-zÄÖÜäöüß]{2,}/.test(s)) continue;            /* nur Saetze */
      if (/[{}]|style=|px|rgba|var\(--|@media|font:/.test(s)) continue;          /* CSS und Markup-Attribute */
      if (/[–—]/.test(s) || /;\s*\S/.test(s.replace(/&[a-z]+;/g, ''))) funde.push(rel + ': ' + s.slice(0, 70));
    }
  });
  ok(!funde.length, 'Kundentexte in ' + datei.length + ' Dateien ohne – — ;' + (funde.length ? ':\n        ' + funde.slice(0, 6).join('\n        ') : ''));
}


/* ═══ K · Testbetrieb: Musteranschrift (v3951) ═══════════════════════════ */
kopf('K  Testbetrieb: Musteranschrift und Platzhalter, solange vivi Vorschau-Funktion ist');
{
  const VS = require(P('backend/src/services/vorschau.js'));
  ok(!VS.eintrag('vivi'), 'vivi steht seit v4350 nicht mehr in vorschau-funktionen.json, der Testbetrieb ist damit aus (echte Namen und Anschrift sind die Vorgabe)');
  const echt = FAELLE.find((x) => x.nr === '2026-1041').d;
  const mit = mapping.nachVivi(Object.assign({}, echt, { str: 'Echtweg', hnr: '77', plz: '33613', ort: 'Echtstadt' }), { musterAnschrift: true, musterNr: '1041' });
  ok(mit.projekt.street === 'Musterstraße' && mit.projekt.house_number === '1041' && mit.projekt.postal_code === '12345' && mit.projekt.city === 'Musterstadt', 'Musteranschrift: Musterstraße 1041, 12345 Musterstadt');
  const txt = JSON.stringify(mit);
  ok(!/Echtweg|Echtstadt|33613/.test(txt), 'die echte Anschrift steht nirgends in Nutzlast, Vorschau oder Hinweisen');
  ok(!pruefeSchema(mit.projekt, rumpfSchema('POST', '/projects'), 'muster').length, 'Musteranschrift passt zum Request-Schema POST /projects');
  const ohneAdr = mapping.nachVivi(Object.assign({}, echt, { str: '', hnr: '', plz: '', ort: '' }), { musterAnschrift: true });
  ok(ohneAdr.ok && ohneAdr.projekt.house_number === '1', 'mit Musteranschrift fehlt keine Anschrift (Hausnummer ohne Nummer: 1)');
  const pk = { projekt: { id: 'p1', street: 'Musterstraße', house_number: '1041', postal_code: '12345', city: 'Musterstadt', purchase_price: 545000, purchase_date: '2025-01-01' } };
  const a1 = mapping.ausVivi(pk, { musterAnschrift: true, stammdaten: true }).felder, a2 = mapping.ausVivi(pk, { stammdaten: true }).felder;   /* v4050: beim Anlegen aus ViVi */
  ok(!a1.str && !a1.hnr && !a1.plz && !a1.ort && a1.kp && a2.str && a2.plz, 'ausVivi liest die Anschrift bei Musteranschrift nicht zurück (Kaufpreis schon), ohne Musteranschrift wie bisher');

  /* Dienst Ende zu Ende gegen die Attrappe, Testbetrieb an */
  const B = attrappe();
  const oid = 'bbbbbbbb-0000-4000-8000-000000000001';
  const objs = { [oid]: { user: USER, data: Object.assign({}, echt, { _obj_seq: '2026-1041', str: 'Echtweg', hnr: '77', ort: 'Echtstadt' }) } };
  const S4 = speicherImArbeitsspeicher(objs);
  viviClient._fensterLeeren();
  const deps4 = (test) => dienst._setzeDeps({ speicher: S4, testbetrieb: async () => test, creds: { getSecret: async () => TOKEN }, client: (t, o) => viviClient.erzeugen(t, Object.assign({}, o, { fetch: B.holen, maxWarten: 0 })), jetzt: () => S4.zeit.jetzt, schlafen: async () => {} });
  deps4(true);
  const vs = await dienst.vorschau(USER, oid, {});
  ok(vs.optionen && vs.optionen.muster_anschrift === false && vs.optionen.platzhalter_namen === true && vs.optionen.testbetrieb === true && vs.nutzlast.projekt.street === 'Echtweg', 'Vorschau im Testbetrieb: echte Anschrift vorgegeben (v4035, Marcel 23.11.), Platzhalter-Mieter an');
  const vsMu = await dienst.vorschau(USER, oid, { muster_anschrift: true });
  ok(vsMu.optionen.muster_anschrift === true && vsMu.nutzlast.projekt.street === 'Musterstraße', 'Haken gesetzt: Musteranschrift');
  const vsAus = await dienst.vorschau(USER, oid, { muster_anschrift: false, platzhalter_namen: false });
  ok(vsAus.optionen.muster_anschrift === false && vsAus.nutzlast.projekt.street === 'Echtweg', 'ausdrücklich abgewählt: echte Anschrift (Wahl des Kunden)');
  await dienst.anlegen(USER, oid, { muster_anschrift: true });   /* v4035: Musterpfad nur noch mit Haken */
  const proj = Object.values(B.st.projekte)[0] || {};
  const rentals = Object.values(B.st.miete);
  ok(proj.street === 'Musterstraße' && proj.house_number === '1041' && !JSON.stringify(B.st).includes('Echtweg'), 'angelegt mit Musterstraße 1041, die echte Straße kam nie bei ViVi an');
  ok(rentals.length && rentals.every((r) => r.tenant_first_name === 'Mieter'), 'Mieter als Platzhalter (' + rentals.length + ' Mietverhältnisse)');
  ok(S4.v[oid].vivi_ids.muster_anschrift === true, 'Verknüpfung merkt sich die Musteranschrift');
  const ab = await dienst.abrufen(USER, oid);
  ok(!ab.felder.str && !ab.felder.plz && !ab.felder.kp && !(ab.info.stamm_aenderungen || []).some((x) => /^(str|hnr|plz|ort)$/.test(x.feld)), 'Zurücklesen: keine Anschrift aus ViVi, die echte bleibt im DealPilot-Objekt, Kaufpreis als Stammdatum nicht gesetzt (v4050)');
  const w = await dienst.werte(USER, oid);
  ok(w.muster_anschrift === true, 'werte() meldet die Musteranschrift an den Browser');
  /* Zuordnen im Testbetrieb */
  const oid2 = 'bbbbbbbb-0000-4000-8000-000000000002';
  objs[oid2] = { user: USER, data: { objart: 'ETW' } };
  const g4 = S4.v[oid]; delete S4.v[oid];   /* v4430 · das ViVi-Objekt gehoert sonst schon zu oid, Zuordnen wuerde 409 */
  await dienst.zuordnen(USER, oid2, proj.id || Object.keys(B.st.projekte)[0], null);
  S4.v[oid] = g4;
  ok(S4.v[oid2] && S4.v[oid2].vivi_ids && S4.v[oid2].vivi_ids.muster_anschrift === true, 'Zuordnen im Testbetrieb: Musteranschrift gemerkt (Anschrift wird nicht zurückgelesen)');
  /* Gegenprobe: ohne Testbetrieb gilt die echte Anschrift */
  deps4(false);
  const vsOhne = await dienst.vorschau(USER, oid, {});
  ok(vsOhne.optionen.muster_anschrift === false && vsOhne.nutzlast.projekt.street === 'Echtweg', 'Gegenprobe: ohne Testbetrieb ist die Vorgabe aus (echte Anschrift)');
  const fe = lies('frontend/js/vivi.js');
  ok(/id="vivi-muster"/.test(fe) && /Anschrift durch Musteranschrift ersetzen/.test(fe) && /muster_anschrift: !!\(ma && ma\.checked\)/.test(fe), 'Vorschaufenster: Schalter „Anschrift durch Musteranschrift ersetzen“, wird mitgeschickt');
}

/* ═══ V5 · Abweichungs-Abgleich beim Auslesen von Unterlagen (v3951) ══════ */
kopf('V5 Unterlagen gegen ViVi: Zustand vivi_abweichung, nie vorgehakt, lokal festlegen statt nach ViVi');
{
  function formular(werte) {
    const els = {};
    function mk(id, wert, tag) {
      const attrs = {}; const cls = new Set();
      const el = { id, tagName: tag || 'INPUT', value: wert == null ? '' : String(wert), readOnly: false, title: '',
        classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
        setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => (k in attrs ? attrs[k] : null), hasAttribute: (k) => k in attrs, removeAttribute: (k) => { delete attrs[k]; },
        dispatchEvent: () => true, insertAdjacentElement: () => {}, focus: () => {} };
      el.parentNode = { querySelector: () => null, querySelectorAll: () => [] };
      els[id] = el; return el;
    }
    Object.keys(werte).forEach((k) => mk(k, werte[k]));
    mk('_vivi', '');
    const doc = { createElement: (tag) => mk('neu' + Object.keys(els).length, '', String(tag).toUpperCase()), getElementById: (id) => els[id] || null,
      querySelectorAll: (q) => (/vivi-verknuepft/.test(q) ? Object.values(els).filter((e) => e.classList.contains('vivi-verknuepft') || e.classList.contains('vivi-eigen')) : []), querySelector: () => null };
    return { els, doc };
  }
  function bauen(werte, quellen) {
    const fb = formular(werte);
    const ctx = frontendModul('frontend/js/vivi-felder.js', { document: fb.doc, globals: { confirm: () => true, parseDe: (x) => { const n = parseFloat(String(x).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : NaN; } } });
    vm.runInContext((quellen && quellen.di) || lies('frontend/js/dokument-import.js'), ctx, { filename: 'dokument-import.js' });
    return { ctx, F: ctx.DpViviFelder, D: ctx.DokumentImport, els: fb.els };
  }
  const STAND = { verknuepft: true, letzter_abruf: '2026-11-22T13:05:00Z', felder: { kp: { wert: 465000 }, nkm: { wert: 950 }, hg_ul: { wert: 2160 }, hg_nul: { wert: 2160 }, 'einheit.0.ist': { wert: 717 }, 'einheit.0.mv_beginn': { wert: '2014-08-01' } }, info: { einheiten: { 0: { nr: '1' } } } };
  const FORM = { kp: '465000', nkm: '950', hg_ul: '2160', hg_nul: '2160', objart: 'ETW', mea: '4,85', wfl: '82' };
  const zeile = (L, f) => (L || []).find((z) => z.feld === f) || {};

  let t = bauen(FORM);
  ok(t.D && typeof t.D.abgleich === 'function' && t.F && typeof t.F.vergleich === 'function', 'dokument-import.js und vivi-felder.js laufen zusammen (echte Dateien)');
  let z = zeile(t.D.abgleich({ kaufpreis_eur: 480000 }, 'kaufvertrag', {}), 'kp');
  ok(z.status === 'abweichung', 'ohne ViVi-Verknüpfung alles wie bisher: Kaufpreis 480.000 gegen 465.000 = abweichung');
  t.F.setzen(STAND);
  z = zeile(t.D.abgleich({ kaufpreis_eur: 480000 }, 'kaufvertrag', {}), 'kp');
  ok(z.status === 'vivi_abweichung' && z.vivi === '465.000' && z.viviWert === 465000, 'verknüpft und abweichend: Zustand vivi_abweichung, laut ViVi 465.000');
  z = zeile(t.D.abgleich({ kaufpreis_eur: 465000 }, 'kaufvertrag', {}), 'kp');
  ok(z.status === 'gleich' && z.viviGleich, 'gleich mit ViVi: „stimmt mit ViVi überein“');
  const hg = t.D.abgleich({ jahr: 2026, art: 'Wirtschaftsplan', einzel: { umlagefaehig_jahr_eur: 2400, nicht_umlagefaehig_jahr_eur: 1284 } }, 'hausgeld', { objart: 'ETW', mea: 4.85 });
  ok(zeile(hg, 'hg_ul').status === 'vivi_abweichung' && zeile(hg, 'hg_nul').status === 'vivi_abweichung' && zeile(hg, 'hg_ul').vivi === '2.160', 'Wirtschaftsplan 2026 mit abweichendem Hausgeld: hg_ul und hg_nul vivi_abweichung');
  const hgGleich = t.D.abgleich({ jahr: 2026, einzel: { umlagefaehig_jahr_eur: 2160, nicht_umlagefaehig_jahr_eur: 2160 } }, 'hausgeld', { objart: 'ETW', mea: 4.85 });
  ok(zeile(hgGleich, 'hg_ul').status === 'gleich' && zeile(hgGleich, 'hg_ul').viviGleich, 'Wirtschaftsplan mit gleichem Hausgeld: gleich');
  z = zeile(t.D.abgleich({ kaltmiete_eur: 1000 }, 'mietvertrag', {}), 'nkm');
  ok(z.status === 'vivi_abweichung' && z.vivi === '950', 'ETW-Mietvertrag 1.000 gegen ViVi 950: vivi_abweichung');
  /* Mietvertrag gegen eine Einheit */
  t.ctx._dpMfh = { einheiten: [{ nr: '1', ist: '717', mv_beginn: '2014-08-01' }, { nr: '2', ist: '717' }] };
  const ev = t.F.einheitVergleich(0, { ist: 750, mv_beginn: '01.08.2014', mv_kaution: 2100 });
  ok(ev.length === 1 && ev[0].id === 'einheit.0.ist' && ev[0].k === 'ist', 'Mietvertrag WE 1: Kaltmiete 750 weicht von ViVi 717 ab, Mietbeginn gleich (01.08.2014 = 2014-08-01), Kaution nicht verknüpft');
  ok(t.F.einheitVergleich(1, { ist: 900 }).length === 0, 'Einheit ohne ViVi-Werte: keine Abweichung');
  /* Entscheidung merken */
  t.F.entscheiden('kp', { wahl: 'vivi', dok: 'Kaufvertrag', dok_wert: '480000', vivi_wert: 465000 });
  z = zeile(t.D.abgleich({ kaufpreis_eur: 480000 }, 'kaufvertrag', {}), 'kp');
  ok(z.status === 'vivi_abweichung' && z.viviEntschieden && z.viviEntschieden.wahl === 'vivi', '„ViVi-Wert behalten“ gemerkt: dieselbe Unterlage fragt nicht noch einmal');
  z = zeile(t.D.abgleich({ kaufpreis_eur: 490000 }, 'kaufvertrag', {}), 'kp');
  ok(z.status === 'vivi_abweichung' && !z.viviEntschieden, 'anderer Wert in der Unterlage: es wird wieder gefragt');
  /* Wert aus der Unterlage nehmen = lokal festlegen */
  ok(t.els.kp.readOnly && t.els.kp.classList.contains('vivi-verknuepft'), 'vorher: Kaufpreis ausgegraut (verknüpft)');
  t.F.lokalFestlegen('kp', '480000', 'Kaufvertrag');
  t.els.kp.value = '480000';
  const v = JSON.parse(t.els._vivi.value);
  ok(v.eigen.kp === '480000' && v.herkunft.kp.quelle === 'Kaufvertrag' && !t.els.kp.readOnly && t.els.kp.classList.contains('vivi-eigen'), '„Wert aus der Unterlage nehmen“: eigene Angabe mit Herkunft, Feld frei');
  t.F.setzen(STAND);
  ok(t.els.kp.value === '480000' && !t.F.istVerknuepft('kp'), 'nächster Abgleich mit ViVi überschreibt die eigene Angabe nicht');
  z = zeile(t.D.abgleich({ kaufpreis_eur: 480000 }, 'kaufvertrag', {}), 'kp');
  ok(z.status === 'gleich' && !z.viviGleich, 'danach: Feld nicht mehr verknüpft, Abgleich gegen das Objekt wie ohne ViVi');

  /* Pruefliste in object-actions.js: nie vorgehakt, Hinweis, Knoepfe, kein Weg nach ViVi */
  const oa = lies('frontend/js/object-actions.js');
  const vf = lies('frontend/js/vivi-felder.js');
  ok(vf.includes("var HINWEIS_ABWEICHUNG = 'Weicht ab. Bitte in ViVi ändern, damit beide gleich sind.';"), 'Hinweis Zeichen für Zeichen: „Weicht ab. Bitte in ViVi ändern, damit beide gleich sind.“');
  ok(/if \(z\.status === 'vivi_abweichung'\) \{ _merged\[z\.feld\]\.nurAktiv = true;/.test(oa) && /\(abw\[id\] !== undefined \|\| it\.nurAktiv\) \? '' : ' checked'/.test(oa), 'Prüftabelle: vivi_abweichung ist nurAktiv, also nie vorgehakt');
  ok(/>ViVi-Wert behalten<\/button>/.test(oa) && />Wert aus der Unterlage nehmen<\/button>/.test(oa) && /<td>laut ViVi<\/td>/.test(oa), 'Knöpfe „ViVi-Wert behalten“ und „Wert aus der Unterlage nehmen“, Spalte „laut ViVi“');
  const fn = (src, name) => { const a = src.indexOf('function ' + name + '('); if (a < 0) return ''; let i = src.indexOf('{', a), tiefe = 0; for (let k = i; k < src.length; k++) { if (src[k] === '{') tiefe++; else if (src[k] === '}') { tiefe--; if (!tiefe) return src.slice(a, k + 1); } } return ''; };
  const ent = fn(oa, '_viviEntscheiden'), lok = fn(vf, 'lokalFestlegen'), ents = fn(vf, 'entscheiden');
  const netz = /apiCall|fetch\(|XMLHttpRequest|sendBeacon|\/vivi\//;
  ok(ent && lok && ents && !netz.test(ent + lok + ents), 'lokal festlegen und Entscheidung merken: kein Netz, kein /vivi/ (schreibt nie nach ViVi)');
  ok(oa.indexOf('_viviEntscheiden(ov);') > 0 && oa.indexOf('_viviEntscheiden(ov);') < oa.indexOf("ov.querySelectorAll('.oabi-tbl input[type=\"checkbox\"]:checked').forEach"), 'Übernehmen: erst lokal festlegen, dann schreiben (sonst setzt die Sperre den Wert zurück)');

  /* Gegenproben */
  const ohne = bauen(FORM, { di: lies('frontend/js/dokument-import.js').split('return zeilen.map(_viviPruefen);').join('return zeilen;') });
  ohne.F.setzen(STAND);
  ok(zeile(ohne.D.abgleich({ kaufpreis_eur: 480000 }, 'kaufvertrag', {}), 'kp').status !== 'vivi_abweichung', 'Gegenprobe rot: ohne _viviPruefen fällt der fehlende Zustand auf');
  const lokNetz = lok.replace('schreiben(v);', "schreiben(v); Auth.apiCall('/vivi/objekt/x', { method: 'POST' });");
  ok(netz.test(lokNetz), 'Gegenprobe rot: ein Aufruf nach ViVi in lokalFestlegen würde gefunden');
}

/* ═══ V4 · Steuerjahre (v4020) ══════════════════════════════════════════ */
kopf('V4 Steuerjahre: Lesepfade, Zeilen der Anlage V, Einstellung, Abruf je Jahr (v4020)');
const STB = JSON.parse(lies('tools/vivi-antworten/steuer-belege-2026-11-23.json'));
/* line_details wie gemessen (55-72 und 46-48 echt), 73-75 und 80-82 aus /receipts desselben Objekts nachgebaut (gleicher Betrag) */
function zeileDetails(nr, jahr, zeile) {
  const o = STB.objekte[nr];
  if (nr === '2026-1157' && jahr === 2026 && zeile === '55-72') return o.zeile_55.line_details;
  if (nr === '2026-1157' && jahr === 2026 && zeile === '46-48') return o.zeile_46.line_details;
  const so = o.steuer[jahr]; const z = so && so.expenses.find((x) => x.zeile === zeile);
  if (!z || !z.amount) return { error: 'Zeile nicht gefunden' };
  const b = o.belege.filter((x) => String(x.date).startsWith(String(jahr)) && Math.abs(x.amount - z.amount) < 0.005);
  return { zeile, label: z.label, amount: z.amount, items: b.map((x) => ({ label: x.payments[0].purpose, date: x.date.split('-').reverse().join('.'), amount: x.amount })), items_truncated: 0 };
}
{
  const st = steuerEntwurf;
  ok(st.AKTIV === undefined && !/steuer\.AKTIV/.test(lies('backend/src/services/vivi/viviDienst.js')), 'kein Schalter mehr: die Einstellung des Nutzers entscheidet (aus, Vorschlag, automatisch)');
  const pf = st.lesePfade('p1', 2026, ['55-72']);
  const TO = SPEC.paths['/tax-overview'] && SPEC.paths['/tax-overview'].get;
  ok(pf.every((x) => x.pfad === '/tax-overview') && TO && ['year', 'project_id', 'line'].every((n) => TO.parameters.some((p) => p.name === n)) && pf[1].abfrage.line === '55-72',
    'Lesepfad nur GET /tax-overview mit year, project_id und line (stehen in der Spezifikation)');
  const mig = lies('backend/migrations/005_tax_records.sql') + lies('backend/migrations/006_tax_extended.sql');
  const spalten = st.ZEILEN.map((z) => z.spalte);
  ok(spalten.every((c) => new RegExp('\\b' + c + '\\b').test(mig)), 'jede Zielspalte steht in tax_records (Migration 005/006): ' + spalten.join(', '));
  const verf = STB.objekte['2026-1157'].zeile_55b.line_details.error;
  ok(st.ZEILEN.every((z) => verf.indexOf(z.zeile + ' ') >= 0) && /Zeile nicht gefunden/.test(verf), 'gemessen: jeder Zeilenbereich steht in der Liste, die ViVi bei einer Einzelzeile nennt (line=55 ist ein Fehler, line=55-72 nicht)');
  const kats = st.ZEILEN.map((z) => z.kat).filter(Boolean);
  ok(kats.every((k) => st.KATEGORIEN.some((x) => x.id === k)) && st.KATEGORIEN.every((x) => kats.indexOf(x.id) >= 0), 'jede Kategorie der Einstellung gehört zu einer Zeile und umgekehrt (' + st.KATEGORIEN.length + ')');
  const n0 = st.einstellungNormal(null), n1 = st.einstellungNormal({ modus: 'quatsch', kategorien: { erhaltung: false, fremd: true } });
  ok(n0.modus === 'vorschlag' && Object.values(n0.kategorien).every(Boolean) && n1.modus === 'vorschlag' && n1.kategorien.erhaltung === false && !('fremd' in n1.kategorien),
    'Einstellung: Vorgabe „als Vorschlag“ mit allen Kategorien, unbekannte Werte fallen weg, abgewählt bleibt abgewählt');
  const jt = Date.parse('2026-11-23T10:00:00Z');
  ok(JSON.stringify(st.jahre('2024-07-01', jt)) === '[2024,2025,2026]' && st.jahre('2009-01-01', jt).length === 8 && st.jahre('2009-01-01', jt)[0] === 2019
    && JSON.stringify(st.jahre(null, jt)) === '[2026]' && JSON.stringify(st.jahre('2030-01-01', jt)) === '[2026]', 'Jahre vom Kaufjahr bis heute, höchstens acht (Anfragebremse), ohne Kaufdatum nur das laufende Jahr');
  const so = STB.objekte['2026-1157'].steuer[2026];
  const det = {}; st.zeilenMitPosten(so).forEach((z) => { det[z] = zeileDetails('2026-1157', 2026, z); });
  const w = st.ausJahr(so, det);
  ok(JSON.stringify(st.zeilenMitPosten(so)) === '["55-72","73-75","80-82"]' && st.zeilenMitPosten(STB.objekte['2026-1053'].steuer[2025]).length === 0, 'Einzelposten nur für gebuchte Belegzeilen (1157 2026: drei Zeilen, 1053 2025: keine)');
  ok(w.erhaltungsaufwand.summe === 1850 && w.erhaltungsaufwand.posten.length === 1 && w.erhaltungsaufwand.posten[0].datum === '2026-11-06' && w.erhaltungsaufwand.art === 'belege'
    && w.nk_umlf.summe === 57.12 && w.sonst_kosten.summe === 297.5 && w.schuldzinsen.summe === 10865.18 && w.schuldzinsen.art === 'summe' && w.schuldzinsen.posten === null && !w.afa && !w.nk_n_umlf,
    '1157 2026 an echten Antworten: Erhaltung 1.850 € (ein Beleg vom 06.11.2026), Betriebskosten 57,12 €, Sonstige 297,50 €, Zinsen 10.865,18 € als Summe, Zeilen mit 0 € kein Wert');
  ok(Object.keys(st.ausJahr(STB.objekte['2026-1157'].steuer[2024], {})).length === 0 && Object.keys(st.ausJahr('Text', {})).length === 0, 'Jahr ohne Buchung (1157 2024, alles 0) und Textantwort: kein Wert');
  /* Abruf an einer Attrappe mit den echten Antworten */
  /* v5920 · „Belege führt ViVi“ ist je Objekt Vorgabe an und liest dann je Jahr zusätzlich GET /receipts. Die Läufe hier
     prüfen den Steuerweg ohne Belegliste (Objekt ausgeschaltet), belegeAn = true den Weg mit Liste. */
  const OB = '00000000-0000-4000-8000-0000000000b1';
  const lauf = async (modus, bremseAb, belegeAn) => {
    const log = [], geschrieben = [];
    let n = 0;
    const cl = { zaehler: { anfragen: 0, bremse429: 0 }, get: async (pfad, q) => {
      n++; cl.zaehler.anfragen++; log.push(pfad + '?' + new URLSearchParams(q).toString());
      if (bremseAb && n >= bremseAb) { const e = new Error('429'); e.code = 'bremse_429'; throw e; }
      const o = STB.objekte['2026-1157'], ue = o.steuer[q.year];
      return { data: q.line ? Object.assign({}, ue, { line_details: zeileDetails('2026-1157', +q.year, q.line) }) : ue };
    } };
    dienst._setzeDeps({ speicher: { einstellungLesen: async () => ({ modus, belege_vivi: belegeAn ? {} : { [OB]: false } }), steuerSchreiben: async (o, j, f) => { geschrieben.push([j, f]); } }, jetzt: () => jt, testbetrieb: async () => false });
    const r = await dienst.steuerLesen(USER, OB, { wirtschaftlicher_uebergang: '2025-03-01' }, {}, cl, {}, 'prj_0XQ3hs2htSc7');
    return { r, log, geschrieben, cl };
  };
  let L = await lauf('vorschlag');
  const f = L.geschrieben[0] && L.geschrieben[0][1];
  ok(L.log.length === 5 && L.log.every((x) => x.startsWith('/tax-overview?')) && JSON.stringify(L.geschrieben[0][0]) === '[2025,2026]' && f['steuer.2026.erhaltungsaufwand'].posten[0].betrag === 1850 && f['steuer.2025.einnahmen_km'].summe === 8550,
    'Abruf 1157 (Kauf 2025): 2 Jahresübersichten plus 3 Belegzeilen, nur GET, steuer.2026.erhaltungsaufwand und steuer.2025.einnahmen_km in vivi_werte');
  L = await lauf('vorschlag', 0, true);
  const fb = L.geschrieben[0] && L.geschrieben[0][1];
  ok(L.log.filter((x) => x.startsWith('/tax-overview?')).length === 5 && L.log.filter((x) => x.startsWith('/receipts?')).length === 2 && L.log.every((x) => /^\/(tax-overview|receipts)\?/.test(x))
    && L.log.some((x) => /^\/receipts\?.*date_from=2025-01-01.*date_to=2025-12-31/.test(x)) && fb && fb['steuer.2025.belege_liste'] && fb['steuer.2025.belege_liste'].art === 'liste' && fb['steuer.2026.erhaltungsaufwand'].posten[0].betrag === 1850,
    'v5920 Belege führt ViVi (Vorgabe an): je Jahr eine Anfrage GET /receipts mit Jahresgrenzen, Liste als steuer.<jahr>.belege_liste, Steuerzeilen unverändert');
  L = await lauf('aus');
  ok(L.log.length === 0 && L.geschrieben.length === 0 && L.r.modus === 'aus', 'Einstellung „aus“: keine Anfrage an ViVi, nichts geschrieben');
  L = await lauf('automatisch', 2);
  ok(L.r.bremse === true && L.geschrieben.length === 1 && JSON.stringify(L.geschrieben[0][0]) === '[2025]' && /Steuerjahre/.test(L.r.fehler), 'Bremse mitten im Abruf: gelesene Jahre bleiben (2025), das Jahr danach behält den alten Stand, kein Abbruch');
  /* werte() liefert die Steuerjahre aus */
  dienst._setzeDeps({ speicher: { verknuepfung: async () => ({ anlage_status: 'fertig', vivi_ids: {} }), einstellungLesen: async () => ({ modus: 'automatisch', kategorien: { zinsen: false } }),
    werteLesen: async () => [{ feld: 'kp', jahr: 0, wert: 1, vivi_quelle: 'projects', gelesen_am: '2026-11-23T09:00:00Z' }, { feld: 'nkm', jahr: 0, wert: 500, vivi_quelle: 'rental-units', gelesen_am: '2026-11-23T09:00:00Z' }, { feld: 'steuer.2026.erhaltungsaufwand', jahr: 2026, wert: w.erhaltungsaufwand, vivi_quelle: 'tax-overview', gelesen_am: '2026-11-23T10:00:00Z' }] }, testbetrieb: async () => false });
  const wt = await dienst.werte(USER, 'o1');
  ok(wt.steuer[2026].erhaltungsaufwand.summe === 1850 && !wt.felder['steuer.2026.erhaltungsaufwand'] && wt.felder.nkm && !wt.felder.kp && wt.steuer_einstellung.modus === 'automatisch' && wt.steuer_einstellung.kategorien.zinsen === false && /2026-11-23T10/.test(wt.steuer_stand),
    'werte(): Steuerjahre unter steuer[jahr][spalte], nicht unter felder (nichts wird ausgegraut), mit Einstellung und Stand');
  let fe = null; try { await dienst.steuerEinstellungSpeichern(USER, { modus: 'immer' }); } catch (e) { fe = e; }
  ok(fe && fe.status === 400, 'unbekannte Einstellung wird abgewiesen (400)');
  const RV = lies('backend/src/routes/vivi.js');
  ok(/router\.get\('\/steuer-einstellung'/.test(RV) && /router\.put\('\/steuer-einstellung'/.test(RV) && RV.indexOf('router.use(viviZugang.sperre())') > 0 && RV.indexOf('router.use(viviZugang.sperre())') < RV.indexOf("'/steuer-einstellung'"), 'Routen GET/PUT /vivi/steuer-einstellung hinter der Plan-Sperre vivi (v4350)');
  dienst._setzeDeps(null);
}

/* ═══ R · Echte Antworten aus dem Testkonto (v3953) ═══════════════════════ */
kopf('R  Echte ViVi-Antworten (Testkonto, 22.11.2026, tools/vivi-antworten/)');
{
  const ECHT = JSON.parse(lies('tools/vivi-antworten/testkonto-2026-11-22.json'));
  const jetzt = Date.parse(ECHT.jetzt);
  const befunde = [], gelesenEcht = [];
  let werte = 0;
  for (const [nr, o] of Object.entries(ECHT.objekte)) {
    const a = o.antworten;
    const mitE = Object.values(o.vivi_ids.einheiten || {}).some((g) => g.index != null);
    const paket = {
      projekt: beobachtet(a.projekt, SPEC.components.schemas.ProjectResource, 'ProjectResource', gelesenEcht),
      einheiten: a.projekt.units.map((u) => beobachtet(u, SPEC.components.schemas.UnitResource, 'UnitResource', gelesenEcht)),
      mietverhaeltnisse: a.mietverhaeltnisse.map((r) => beobachtet(r, SPEC.components.schemas.RentalUnitResource, 'RentalUnitResource', gelesenEcht)),
      darlehen: a.darlehen.map((f) => beobachtet(f, SPEC.components.schemas.FinancingResource, 'FinancingResource', gelesenEcht)),
      tilgungsplan: { data: a.tilgungsplan_anfang }
    };
    const F = mapping.ausVivi(paket, { vivi_ids: o.vivi_ids, mitEinheiten: mitE, objart: o.objart, jetzt, musterAnschrift: true, stammdaten: true }).felder;   /* v4050: Abbildung wie beim Anlegen aus ViVi */
    const z = mapping.zahl;
    const soll = (feld, w) => { if (w == null || w === '') return; werte++; const ist = F[feld] && F[feld].wert; const g = typeof w === 'number' ? Math.abs(z(ist) - w) < 0.01 : String(ist) === String(w); if (!g) befunde.push(nr + ' ' + feld + ': ' + JSON.stringify(ist) + ' statt ' + JSON.stringify(w)); };
    const g = o.gesendet;
    soll('kp', g.projekt.purchase_price); soll('wirtschaftlicher_uebergang', g.projekt.purchase_date);
    if (g.projekt.construction_year) soll('baujahr', String(g.projekt.construction_year));
    ['str', 'hnr', 'plz', 'ort'].forEach((k) => { if (F[k]) befunde.push(nr + ' ' + k + ' trotz Musteranschrift zurückgelesen'); });
    g.einheiten.forEach((e) => {
      const P = mitE ? 'einheit.' + e.index + '.' : '';
      const m = e.mietverhaeltnis;
      if (!m) { if (mitE) soll(P + 'status', 'leer'); return; }
      if (mitE) { soll(P + 'status', 'vermietet'); soll(P + 'ist', m.rent); soll(P + 'wfl', m.unit_square_meters); if (m.deposit_amount) soll(P + 'mv_kaution', m.deposit_amount); }
      else { soll('nkm', m.rent); soll('wfl', m.unit_square_meters); }
      soll(P + 'nk_vorauszahlung', m.monthly_utility_costs); soll(P + 'mv_beginn', m.rental_start); soll(P + 'mv_befristet_bis', m.rental_end);
      soll(P + 'mv_letzte_erhoehung', m.last_rent_increase);
      if (!m.last_rent_increase && F[P + 'mv_letzte_erhoehung']) befunde.push(nr + ' ' + P + 'mv_letzte_erhoehung: ViVi-Vorgabe (= Mietbeginn) als Erhöhung gelesen');
      /* v5800 · Stellplatz (parking_space/garage) und Küche (other, Küche) getrennt */
      const amS = (m.amenities || []).filter((x) => x.type !== 'other'), amK = (m.amenities || []).filter((x) => x.type === 'other' && /Küche/.test(x.description || ''));
      if (amS.length) soll(mitE ? P + 'stellplatz_miete' : 'ze_stp_monat', amS.reduce((s, x) => s + x.monthly_rent, 0));
      if (amK.length) soll(mitE ? P + 'kueche_miete' : 'ze_kueche_monat', amK.reduce((s, x) => s + x.monthly_rent, 0));
    });
    g.darlehen.forEach((d) => { const k = d.schluessel; soll(k, d.body.financing_amount); soll(k + 'z', d.body.interest_rate); if (d.body.initial_repayment != null) soll(k + 't', d.body.initial_repayment); });
  }
  ok(!befunde.length && werte > 60, 'Rundweg an echten Antworten: ' + werte + ' gesendete Werte kommen gleich zurück, Anschrift bleibt liegen' + (befunde.length ? ':\n        ' + befunde.slice(0, 10).join('\n        ') : ''));
  const fehltEcht = [...new Set(gelesenEcht.filter((x) => !x[2]).map((x) => x[0] + '.' + x[1]))];
  ok(gelesenEcht.length > 50 && !fehltEcht.length, 'ausVivi liest an echten Antworten nur Felder aus den Resource-Schemas' + (fehltEcht.length ? ': ' + fehltEcht.join(', ') : ''));
  /* Was ViVi selbst setzt (gemessen): letzte Erhoehung = Mietbeginn, Vertragsart free_rent, Einheit 1 ohne Flaeche */
  const b1158 = ECHT.objekte['2026-1158'].antworten.mietverhaeltnisse[0];
  ok(b1158.last_rent_increase === b1158.rental_start && b1158.contract_type === 'free_rent', 'gemessen: ViVi setzt last_rent_increase = rental_start und contract_type free_rent, wenn nichts gesendet wird');
  const o1006 = ECHT.objekte['2026-1006'];
  const e1006 = o1006.antworten.projekt.units.find((u) => u.id === o1006.vivi_ids.auto_einheit);
  ok(e1006 && e1006.identifier === 'Einheit 1' && e1006.square_meters == null, 'gemessen: ohne Mietverhältnis bleibt die automatische Einheit „Einheit 1“ ohne Fläche (2026-1006)');
  ok(/einheitBeimAnlegen/.test(lies('backend/src/services/vivi/viviDienst.js')), 'deshalb benennt anlegen() die automatische Einheit einmal per PATCH (Marcel 22.11.2026, Teil C und D)');
  const nkPlan = mapping.nachVivi({ objart: 'MFH', kp: '100000', wirtschaftlicher_uebergang: '2026-01-01', grundsteuer: '336', _mfh: { einheiten: [{ nr: '1', wfl: '79', ist: '717', status: 'vermietet', mv_beginn: '2020-01-01' }, { nr: '2', wfl: '79', ist: '717', status: 'vermietet', mv_beginn: '2020-01-01' }] } }, { musterAnschrift: true });
  ok(nkPlan.hinweise.some((h) => /auffällig niedrig/.test(h)) && nkPlan.einheiten[0].miete.monthly_utility_costs === 14, 'abgeleitete NK-Vorauszahlung unter 0,50 €/m²: Hinweis „auffällig niedrig“, der Wert selbst bleibt (14 €)');
  /* V4 an den echten Antworten */
  const so = ECHT.steueruebersicht_objekt;
  ok(so && typeof so === 'object' && Array.isArray(so.income) && so.income.some((x) => x.zeile === '13-15'), 'gemessen: /tax-overview mit project_id liefert ein Objekt mit income[]/expenses[] und Zeilenbereichen (Spezifikation sagt string)');
  const tv = steuerEntwurf.ausSteueruebersicht(so);
  ok(tv.einnahmen_km === 32850 && tv.einnahmen_nk === 9760 && tv.schuldzinsen === 15524.77 && tv.erhaltungsaufwand === undefined, 'Steuerübersicht als Objekt: Zeile 13-15, 20, 46-48 erkannt, Betrag 0 (nichts gebucht) ist kein Wert');
  const ko = ECHT.objekte['2026-1041'].antworten.costs;
  ok(ko && !Array.isArray(ko) && 'realized_costs' in ko && !Object.keys(steuerEntwurf.ausJahr(ko, null)).length, 'gemessen: /costs ist ein Summen-Objekt ohne Steuerkategorie und ohne Jahr, daraus wird nichts gelesen');
}

/* ═══ R2 · nach den Bewegungsdaten (v3966) ═══════════════════════════════ */
kopf('R2 Echte Antworten nach Mietanpassung, Mietende, Sondertilgung, Belegen');
{
  const ECHT = JSON.parse(lies('tools/vivi-antworten/testkonto-2026-11-22.json')).nach_schritt3;
  const heute = '2026-11-22';
  const r1041 = ECHT.mietverhaeltnisse_1041;
  const we = (n) => r1041.find((r) => r.unit.identifier.startsWith('WE ' + n));
  ok(we(1).last_rent_increase === '2026-11-01' && we(1).rent === 590, 'gemessen: ViVi setzt last_rent_increase auch bei einer reinen NK-Anpassung (1041 WE 1, Kaltmiete 590 unverändert)');
  ok(mapping.letzteErhoehung(we(1), ECHT.mietverlauf[we(1).id], heute) === null,
    'NK-Anpassung ist keine Mieterhöhung: letzte Erhöhung von WE 1 kommt nicht als 01.11.2026 zurück');
  ok(mapping.letzteErhoehung(we(2), ECHT.mietverlauf[we(2).id], heute) === '2026-11-01', 'Mieterhöhung WE 2 600 → 630 zum 01.11.2026 aus dem Mietverlauf');
  ok(mapping.letzteErhoehung({ last_rent_increase: '2026-11-01', rental_start: '2011-05-01' }, null, heute) === '2026-11-01', 'ohne Mietverlauf gilt last_rent_increase (außer Mietbeginn)');
  const L = r1041.map((r) => ({ id: r.unit_id, identifier: r.unit.identifier, unit_type: 'residential', square_meters: r.unit.square_meters }));
  const F = mapping.ausVivi({ projekt: { id: 'p' }, einheiten: L, mietverhaeltnisse: r1041, darlehen: [], mietverlauf: ECHT.mietverlauf },
    { vivi_ids: {}, mitEinheiten: true, objart: 'MFH', jetzt: Date.parse(heute + 'T12:00:00Z'), musterAnschrift: true }).felder;
  const ist = [0, 1, 2, 3, 4, 5].map((i) => F['einheit.' + i + '.status'] && F['einheit.' + i + '.status'].wert === 'vermietet' ? F['einheit.' + i + '.ist'].wert : 0).reduce((a, b) => a + b, 0);
  ok(F['einheit.5.status'].wert === 'leer' && ist === 2805 && F['einheit.0.nk_vorauszahlung'].wert === 185 && F['einheit.1.ist'].wert === 630,
    '1041: WE 6 nach Mietende leer, Nettokaltmiete 590 + 630 + 585 + 585 + 415 = ' + ist + ' (Testplan 4.6: 2.805), WE 1 NK 185, WE 2 630');
  const d = ECHT.darlehen_1157;
  const erg = mapping.ausVivi({ projekt: {}, einheiten: [], mietverhaeltnisse: [], darlehen: d, tilgungsplan: { data: [{ date: '2026-10-31', remaining_debt_after: 330000 }, { date: '2026-10-31', remaining_debt_after: 48818.37 }, { date: '2026-11-30', remaining_debt_after: 1 }] } },
    { vivi_ids: {}, jetzt: Date.parse(heute + 'T12:00:00Z') });
  ok(erg.info.restschuld_heute.wert === 373818.37 && erg.info.restschuld_heute.sondertilgung === 5000 && erg.felder.d2 && erg.felder.d2.wert === 50000,
    '1157: Sondertilgung 5.000 € am 15.11. senkt die Restschuld heute (378.818,37 → 373.818,37), die Darlehenssumme bleibt 50.000 (Testplan 4.9)');
  const soll = { '2026-1157': 1850, '2026-1041': 4760, '2026-1053': 2380, '2026-001': 980 };
  const st = Object.keys(soll).map((k) => [k, steuerEntwurf.ausSteueruebersicht(ECHT.steueruebersicht[k]).erhaltungsaufwand]);
  ok(st.every(([k, v]) => v === soll[k]), 'V4 mit echten Belegen: Erhaltungsaufwand 2026 ' + st.map(([k, v]) => k + ' ' + v).join(', ') + ' (Testplan 7.4)');
  const b = ECHT.beleg_beispiel;
  ok(b && b.status === 'booked' && b.payments && b.payments[0] && b.payments[0].is_manual === true, 'gemessen: hochgeladene Belege als manuelle Transaktion gebucht (/receipts status booked)');
}

/* ── Teil S · v3996 in ViVi geloeschtes Objekt (Marcel 23.11.2026) ─────────────────────── */
console.log('\nTeil S · in ViVi gelöscht: Verknüpfung lösen nur bei eindeutigem Befund');
{
  const fall = async (liste, projektFehler) => {
    const st = { geloest: 0, fehler: null };
    const sp = {
      verknuepfung: async () => ({ anlage_status: 'fertig', vivi_objekt_id: 'prj_weg', vivi_account_id: null, vivi_ids: {} }),
      objektHolen: async () => ({ data: { objart: 'ETW' } }),
      loesen: async () => { st.geloest++; return true; },
      protokoll: async () => {}, abrufFehler: async (o, t) => { st.fehler = t; }, werteSchreiben: async () => {}
    };
    const cl = { zaehler: { anfragen: 0, bremse429: 0 }, get: async (p) => {
      cl.zaehler.anfragen++;
      if (p === '/projects') { if (liste instanceof Error) throw liste; return liste; }
      if (/^\/projects\/prj_weg$/.test(p)) { const e = new Error('404'); e.code = projektFehler; throw e; }
      return { data: [] };
    } };
    dienst._setzeDeps({ speicher: sp, creds: { getSecret: async () => 'x' }, client: () => cl, jetzt: () => Date.parse('2026-11-23T10:00:00Z'), schlafen: async () => {}, testbetrieb: async () => false });
    let e = null; try { await dienst.abrufen(USER, 'o1', { client: cl }); } catch (x) { e = x; }
    return { st, e };
  };
  let r = await fall({ data: [{ id: 'prj_anders' }] }, 'nicht_gefunden');
  ok(r.st.geloest === 1 && r.e && r.e.status === 410 && r.e.code === 'in_vivi_geloescht', 'S1 404 und nicht in der Liste: Verknüpfung gelöst, Antwort 410 in_vivi_geloescht');
  r = await fall({ data: [{ id: 'prj_weg' }] }, 'nicht_gefunden');
  ok(r.st.geloest === 0 && r.e && r.e.code === 'nicht_gefunden', 'S2 404, aber in der Liste: nichts gelöst (Rechte, Konto), Fehler bleibt sichtbar');
  r = await fall({ data: [{ id: 'prj_anders' }], links: { next: '?page=2' } }, 'nicht_gefunden');
  ok(r.st.geloest === 0, 'S3 Liste hat eine weitere Seite: unklar, nichts gelöst');
  r = await fall(Object.assign(new Error('429'), { code: 'bremse_429' }), 'nicht_gefunden');
  ok(r.st.geloest === 0 && r.e && r.e.code === 'nicht_gefunden', 'S4 Liste nicht lesbar (Bremse): nichts gelöst');
  r = await fall({ data: [] }, 'nicht_berechtigt');
  ok(r.st.geloest === 0, 'S5 kein 404 (Rechte): nichts gelöst, auch bei leerer Liste');
  const VJ = lies('frontend/js/vivi.js'), VF = lies('frontend/js/vivi-felder.js');
  ok(/in_vivi_geloescht/.test(VJ) && /DpViviFelder\.setzen\(_stand\)/.test(VJ), 'S6 Browser: bei in_vivi_geloescht fallen die Sperren, Werte bleiben, Objekt wird gespeichert');
  ok(!/im Reiter Objekt ausgegraut/.test(VJ) && /function reiterText/.test(VJ), 'S7 Deal-Aktion nennt die gemessenen Reiter statt immer „Reiter Objekt“');

  /* v5390t5 · Marcel 30.11.2026: in ViVi geloescht -> Status 'geloescht' statt stummer Loesung, Hinweis, neu uebertragen */
  {
    const OID = 'o-t5';
    const mem = speicherImArbeitsspeicher({ [OID]: { user: USER, data: { objart: 'ETW' } } });
    mem.v[OID] = { object_id: OID, user_id: USER, vivi_objekt_id: 'prj_weg', vivi_account_id: null, vivi_ids: { projekt: 'prj_weg', einheiten: { a: 1 } }, herkunft: 'zugeordnet', anlage_status: 'fertig' };
    mem.w[OID] = [{ feld: 'ist_miete', jahr: 0, wert: 500 }];
    const cl5 = { zaehler: { anfragen: 0, bremse429: 0 }, get: async (p) => { cl5.zaehler.anfragen++; if (p === '/projects') return { data: [{ id: 'prj_anders' }] }; if (String(p).indexOf('/projects/prj_weg') === 0) { const e = new Error('404'); e.code = 'nicht_gefunden'; throw e; } return { data: [] }; } };
    dienst._setzeDeps({ speicher: mem, creds: { getSecret: async () => 'x' }, client: () => cl5, jetzt: () => Date.parse('2026-11-30T10:00:00Z'), schlafen: async () => {}, testbetrieb: async () => false });
    let e5 = null; try { await dienst.abrufen(USER, OID, { client: cl5 }); } catch (x) { e5 = x; }
    ok(e5 && e5.status === 410 && e5.code === 'in_vivi_geloescht' && mem.v[OID] && mem.v[OID].anlage_status === 'geloescht' && !mem.w[OID],
      'T5-1 404 und nicht in der Liste: Zeile bleibt mit Status geloescht, gelesene ViVi-Werte fallen weg');
    ok(!/[;–—]/.test(String(e5 && e5.message)) && /neu übertragen/.test(String(e5 && e5.message)), 'T5-2 Hinweistext ohne Gedankenstrich und Semikolon, nennt den Weg „neu übertragen“');
    ok((await mem.faelligeAbrufe()).every((x) => x.object_id !== OID), 'T5-3 Takt: eine geloeschte Verknüpfung wird nicht mehr abgerufen, kein Fehlversuch alle 6 Stunden');
    const wv = await dienst.werte(USER, OID);
    ok(wv.verknuepft === false && wv.status === 'geloescht' && /ViVi nicht mehr/.test(wv.letzter_fehler || ''), 'T5-4 werte(): nicht verknüpft, Status geloescht, Hinweis für die Deal-Aktion');
    const z5 = await mem.beanspruchen(USER, OID, null);
    ok(z5 && z5.fortsetzen === false && z5.zeile.anlage_status === 'laeuft' && z5.zeile.vivi_objekt_id === null && !z5.zeile.vivi_ids.projekt && z5.zeile.herkunft === 'angelegt',
      'T5-5 Neu übertragen: dieselbe Zeile startet neu, alte ViVi-IDs sind weg, nichts wird an ein gelöschtes Projekt angehängt');
    mem.v[OID].anlage_status = 'geloescht';
    const zz = await mem.zuordnen(USER, OID, 'prj_neu', null);
    ok(zz && zz.anlage_status === 'fertig' && zz.vivi_objekt_id === 'prj_neu' && (await mem.verknuepfteViviIds(USER)).includes('prj_neu'), 'T5-6 Mit anderem ViVi-Objekt verknüpfen geht aus dem Status geloescht');
    /* Gegenprobe: abgebrochen bleibt Fortsetzen, fertig wird nicht neu beansprucht */
    mem.v[OID].anlage_status = 'abgebrochen'; mem.v[OID].herkunft = 'angelegt'; mem.v[OID].vivi_ids = { projekt: 'prj_neu' };
    const g1 = await mem.beanspruchen(USER, OID, null);
    mem.v[OID].anlage_status = 'fertig';
    const g2 = await mem.beanspruchen(USER, OID, null);
    ok(g1 && g1.fortsetzen === true && g1.zeile.vivi_ids.projekt === 'prj_neu' && g2 === null, 'T5-7 Gegenprobe: abgebrochen setzt fort (IDs bleiben), fertig wird nie neu angelegt');
    const BV = lies('frontend/js/buchhaltung-verbinden.js'), SPX = lies('backend/src/services/vivi/viviSpeicher.js'), MIG = lies('backend/migrations/136_vivi_geloescht.sql');
    ok(/st.geloescht === true/.test(BV) && /data-buha="/.test(BV) && /r.status === 'geloescht'/.test(VJ) && /anlage_status === 'geloescht'/.test(VJ)
      && /'geloescht'/.test(MIG) && /alsGeloeschtMarkieren/.test(SPX) && /anlage_status <> 'geloescht'/.test(SPX),
      'T5-8 Deal-Aktion und Bestandsliste zeigen „In ViVi gelöscht“ mit Neu-anlegen und Verknüpfen, Migration 136 erlaubt den Status');
  }
  const dS = { objart: 'MFH', str: 'A', hnr: '1', plz: '33607', ort: 'B', kp: 400000, wirtschaftlicher_uebergang: '2024-07-01', ze_stp_monat: 70, _mfh: { einheiten: [{ nr: '1', wfl: 60, ist: 500, status: 'vermietet' }, { nr: '2', wfl: 60, ist: 500, status: 'vermietet' }] } };
  const hS = (d) => mapping.nachVivi(d, {}).hinweise.filter((h) => /Stellplatzmiete/.test(h)).length;
  const pS = mapping.nachVivi(dS, {});
  ok(hS(dS) === 1 && !pS.einheiten.some((e) => e.einheit.unit_type === 'ancillary'), 'S9 F19: Stellplatzmiete nur am Objekt: Hinweis, keine Nebeneinheit (Marcel 23.11.)');
  dS._mfh.einheiten[0].stellplatz_miete = 35;
  ok(hS(dS) === 0 && mapping.nachVivi(dS, {}).einheiten[0].miete.amenities[0].monthly_rent === 35, 'S10 Stellplatz an der Wohnung geht als amenity des Mieters mit, kein Hinweis');
  const eA = mapping.erhoehungenAus({ rent_changes: [
    { id: 'a', effective_date: '2025-03-01', status: 'active', adjustment_type: 'rent_increase', previous_rent: 470, new_rent: 495 },
    { id: 'b', effective_date: '2026-11-01', status: 'active', adjustment_type: 'utility_adjustment', previous_rent: 495, new_rent: 495 },
    { id: 'c', effective_date: '2026-11-01', status: 'active', adjustment_type: 'index_rent', previous_rent: 495, new_rent: 520 },
    { id: 'd', effective_date: '2027-01-01', status: 'active', previous_rent: 520, new_rent: 540 },
    { id: 'e', effective_date: '2025-06-01', status: 'cancelled', previous_rent: 495, new_rent: 999 }] }, '2026-11-23');
  ok(eA.length === 2 && eA[0].datum === '2025-03-01' && eA[0].von === 470 && eA[0].auf === 495 && eA[0].art === '558' && eA[1].art === 'index' && eA[1].id === 'vivi-c',
    'S11 Mietverlauf → Mieterhöhungen: zwei Erhöhungen, NK-Anpassung, Zukunft und Storno nicht (Kauf 2024, heute 2026)');
  const rA = { id: 'r1', unit_id: 'u1', occupancy_type: 'rented', rent: 520, rental_start: '2016-09-01' };
  const fA = mapping.ausVivi({ projekt: { id: 'p' }, einheiten: [{ id: 'u1', unit_type: 'residential', square_meters: 58.5 }], mietverhaeltnisse: [rA],
    mietverlauf: { r1: { rent_changes: [{ id: 'c', effective_date: '2026-11-01', status: 'active', previous_rent: 495, new_rent: 520 }] } } },
    { vivi_ids: {}, mitEinheiten: false, objart: 'ETW', jetzt: Date.parse('2026-11-23T10:00:00Z') });
  ok(fA.info.erhoehungen && fA.info.erhoehungen.objekt && fA.info.erhoehungen.objekt[0].auf === 520 && fA.felder.nkm.wert === 520,
    'S12 ETW: Liste unter info.erhoehungen.objekt, Nettokaltmiete heute 520 (Ankauf-Stand bleibt unberührt, ViVi schreibt nur Ist heute)');
  ok(/function erhoehungenMischen/.test(VF) && /\^vivi-/.test(VF) && /erhoehungenUebernehmen\(info\)/.test(VF), 'S13 Browser mischt: ViVi-Einträge ersetzt, eigene bleiben, gleicher Tag eigener gewinnt');
  ok(/v3998a/.test(VF) && /behalten\[id\] = true/.test(VF) && /if \(behalten\[id\]\) return;/.test(VF), 'S14 Betrag der Erhöhung leer aus ViVi, Datum unverändert: Betrag aus DealPilot bleibt (gemessen 1177, 50 € gingen verloren)');
  ok(/function alleSelbst/.test(VF) && /data-vivi="alle-selbst"/.test(VJ) && /data-vivi="alle-vivi"/.test(VJ), 'S8 alle Schlösser auf einmal: selbst festlegen und aus ViVi übernehmen');
}

/* ═══ T · Steuerjahre im Browser (v4020) ═════════════════════════════════ */
kopf('T  Steuerjahre aus ViVi: Kategorien, Sperre, keine Doppelung, automatisch nur offene Jahre');
{
  const QT = 'frontend/js/vivi-steuer-abgleich.js';
  const K = require(P(QT));
  const o57 = STB.objekte['2026-1157'];
  const det = {}; steuerEntwurf.zeilenMitPosten(o57.steuer[2026]).forEach((z) => { det[z] = zeileDetails('2026-1157', 2026, z); });
  const V26 = steuerEntwurf.ausJahr(o57.steuer[2026], det), V25 = steuerEntwurf.ausJahr(o57.steuer[2025], {});
  const dpSt = { 2026: { nk_umlf: { wert: 1200, eigen: false }, einnahmen_km: { wert: 11880, eigen: false } }, 2025: { einnahmen_km: { wert: 8000, eigen: true } } };
  const ctx = (jahr, x) => Object.assign({ jahr, heuteJahr: 2026, einstellung: { modus: 'vorschlag', kategorien: {} }, einsteiger: false,
    dp: (sp) => (dpSt[jahr] && dpSt[jahr][sp]) || { wert: 0, eigen: false }, buchungen: [], status: 'geplant', fest: false }, x || {});
  const zl = (a, sp) => a.zeilen.find((z) => z.spalte === sp);
  let a = K.jahrAbgleich(V26, ctx(2026));
  ok(zl(a, 'erhaltungsaufwand').aktion === 'uebernehmen' && zl(a, 'erhaltungsaufwand').modus === 'addieren' && zl(a, 'erhaltungsaufwand').wert === 1850 && zl(a, 'erhaltungsaufwand').neu[0].datum === '2026-11-06'
    && zl(a, 'einnahmen_km').aktion === 'laufend' && zl(a, 'schuldzinsen').aktion === 'laufend' && !a.auto.length,
    'T1 Vorschlag 1157 2026: Erhaltung 1.850 € neu (Beleg 06.11.2026), Miete und Zinsen im laufenden Jahr nur ansehen, nichts automatisch');
  a = K.jahrAbgleich(V26, ctx(2026, { einstellung: { modus: 'automatisch', kategorien: {} } }));
  ok(a.auto.map((z) => z.spalte).sort().join() === 'erhaltungsaufwand,sonst_kosten' && zl(a, 'nk_umlf').ersetztSchaetzung === true,
    'T2 automatisch 2026: Erhaltung und Sonstige gehen hinein, Betriebskosten 57,12 € nicht (ersetzte die Schätzung 1.200 €), laufende Summen nicht');
  a = K.jahrAbgleich(V25, ctx(2025, { einstellung: { modus: 'automatisch', kategorien: {} } }));
  ok(zl(a, 'einnahmen_km').aktion === 'uebernehmen' && zl(a, 'einnahmen_km').modus === 'setzen' && zl(a, 'einnahmen_km').wert === 8550 && zl(a, 'einnahmen_km').abw === 550 && a.auto.some((z) => z.spalte === 'einnahmen_km'),
    'T3 abgeschlossenes Jahr 2025 offen: Mieteinnahmen 8.550 € laut ViVi gegen 8.000 € (Abweichung +550 €) gehen automatisch hinein');
  const sp = ['erklaert', 'bescheid'].map((s) => K.jahrAbgleich(V25, ctx(2025, { status: s, einstellung: { modus: 'automatisch', kategorien: {} } })));
  const fe = K.jahrAbgleich(V25, ctx(2025, { fest: true, einstellung: { modus: 'automatisch', kategorien: {} } }));
  ok(sp.every((x) => x.gesperrt && !x.auto.length && x.offen > 0 && zl(x, 'einnahmen_km').aktion === 'uebernehmen') && fe.gesperrt && !fe.auto.length,
    'T4 erklärt, Bescheid und festgeschrieben: nie automatisch, die Abweichung steht als Vorschlag da');
  a = K.jahrAbgleich(V26, ctx(2026, { buchungen: [{ feld: 'sonst_kosten', betrag: 1850, datum: '2026-11-06' }] }));
  const b2 = K.jahrAbgleich(V26, ctx(2026, { buchungen: [{ feld: 'erhaltungsaufwand', betrag: 1850, datum: '2026-11-07' }] }));
  const zwei = K.jahrAbgleich({ erhaltungsaufwand: { summe: 200, kat: 'erhaltung', art: 'belege', zeile: '55-72', posten: [{ datum: '2026-03-01', betrag: 100 }, { datum: '2026-03-01', betrag: 100 }] } }, ctx(2026, { buchungen: [{ feld: 'erhaltungsaufwand', betrag: 100, datum: '2026-03-01' }] }));
  ok(zl(a, 'erhaltungsaufwand').aktion === 'gleich' && zl(a, 'erhaltungsaufwand').erfasst.length === 1 && zl(b2, 'erhaltungsaufwand').aktion === 'uebernehmen' && zl(zwei, 'erhaltungsaufwand').wert === 100,
    'T5 keine Doppelung: gleicher Betrag und gleiches Datum gilt als erfasst (auch unter anderem Posten), anderes Datum ist neu, zwei gleiche Belege gegen einen erfassten: einer neu');
  a = K.jahrAbgleich(V26, ctx(2026, { einstellung: { modus: 'automatisch', kategorien: { erhaltung: false, sonstige: false } } }));
  ok(!zl(a, 'erhaltungsaufwand') && !zl(a, 'sonst_kosten') && a.abgewaehlt === 2 && !a.auto.length, 'T6 abgewählte Kategorien erscheinen nicht und werden nie geschrieben');
  a = K.jahrAbgleich(V26, ctx(2026, { einsteiger: true, einstellung: { modus: 'automatisch', kategorien: {} } }));
  const QS = lies(QT);
  ok(!a.auto.length && /if \(einsteiger\(\)\) \{ host\.innerHTML = ''; return; \}/.test(QS) && /&& !einsteiger\(\)\); \}/.test(QS), 'T7 Einsteiger: keine Einstellung, keine Karte, nichts automatisch');
  ok(K.jahrAbgleich(V26, ctx(2026, { einstellung: { modus: 'aus', kategorien: {} } })).zeilen.length === 0, 'T8 Einstellung aus: keine Zeilen');
  a = K.jahrAbgleich(V25, ctx(2025, { dp: () => null, einstellung: { modus: 'automatisch', kategorien: {} } }));
  ok(a.zeilen.every((z) => z.aktion === 'ausserhalb') && !a.auto.length, 'T9 Jahr nicht in der Zeitleiste des Reiters Steuer: nur Hinweis');
  a = K.jahrAbgleich({ afa: { summe: 4100, kat: null, art: 'vergleich', zeile: '33-35' } }, ctx(2025, { einstellung: { modus: 'automatisch', kategorien: {} } }));
  ok(zl(a, 'afa').aktion === 'vergleich' && !a.offen, 'T10 AfA aus ViVi nur zum Vergleich, nie übernehmen');
  /* nach dem Uebernehmen: eigener Wert = ViVi, die Posten als Buchung gemerkt */
  const a25 = K.jahrAbgleich(V25, ctx(2025, { dp: (s) => ({ wert: s === 'einnahmen_km' ? 8550 : s === 'einnahmen_nk' ? 2385 : s === 'schuldzinsen' ? 10290.69 : 0, eigen: true }) }));
  const a26 = K.jahrAbgleich(V26, ctx(2026, { buchungen: V26.erhaltungsaufwand.posten.concat(V26.sonst_kosten.posten, V26.nk_umlf.posten).map((p) => ({ betrag: p.betrag, datum: p.datum })) }));
  ok(a25.offen === 0 && a26.offen === 0, 'T11 zweiter Lauf nach der Übernahme: nichts mehr offen (automatisch schreibt nicht doppelt)');
  /* Gegenproben am echten Quelltext */
  const lade = (t) => { const m = { exports: {} }; vm.runInNewContext(t, { module: m, globalThis: {}, window: undefined }); return m.exports; };
  const g1 = lade(QS.replace('!ctx.einsteiger && !sperre && ', '!ctx.einsteiger && '));
  const g2 = lade(QS.replace('if (!(p && b && p.datum', 'if (true || !(p && b && p.datum'));   /* v5920 · gleicherPosten mit Toleranz: neuer Anker */
  ok(g1.jahrAbgleich(V25, ctx(2025, { status: 'erklaert', einstellung: { modus: 'automatisch', kategorien: {} } })).auto.length > 0
    && zl(g2.jahrAbgleich(V26, ctx(2026, { buchungen: [{ betrag: 1850, datum: '2026-11-06' }] })), 'erhaltungsaufwand').aktion === 'uebernehmen' && QS.indexOf('!ctx.einsteiger && !sperre && ') > 0,
    'Gegenproben rot: ohne Sperre schriebe „automatisch“ ins erklärte Jahr, ohne Belegvergleich käme der erfasste Beleg doppelt');
  const VJ = lies('frontend/js/vivi.js'), IX = lies('frontend/index.html');
  ok(/dp:vivi-stand/.test(VJ) && /standMelden\(\);/.test(VJ) && /pk-vivi-steuer/.test(VJ) && /DpViviSteuer\.einstellungKarte/.test(VJ), 'vivi.js meldet jeden Stand (dp:vivi-stand) und trägt die Einstellung in die Verbindungskarte');
  ok(IX.indexOf('js/vivi-steuer-abgleich.js?v=') > IX.indexOf('js/vivi.js?v='), 'index.html lädt vivi-steuer-abgleich.js nach vivi.js');
  ok(/DpViviZugang\.frei\(\)/.test(QS) && /aenderungErlaubt\(jahr, 'steuer'\)/.test(QS) && /a\.auto\.length\) n \+= uebernehmen\(j, a\.auto, true\)/.test(QS),
    'Browser: nur mit Plan-Merkmal vivi (v4350), Übernehmen von Hand fragt bei erklärt/Bescheid nach, automatisch nur aus der auto-Liste des Kerns');
  ok(/quelle: 'ViVi'/.test(QS) && /vivi-st-marke/.test(QS) && /'yearly-tax-form-box'/.test(QS), 'Herkunft „ViVi“ je übernommenem Wert, Marke am Feld im Reiter Steuer');
}

{
  const dE = { objart: 'ETW', str: 'A', hnr: '1', plz: '33607', ort: 'B', kp: 300000, wirtschaftlicher_uebergang: '2025-04-01', nkm: 950, wfl: 70, stellplatz_miete_monat: '60', ze: '60' };
  const am = mapping.nachVivi(dE, {}).einheiten[0].miete.amenities;
  ok(am && am[0] && am[0].monthly_rent === 60, 'S15 v4032 Stellplatz nur im Reiter Objekt (stellplatz_miete_monat, gemessen 1157) geht als amenity mit');
  const K = (await import('node:module')).createRequire(import.meta.url)('../frontend/js/vivi-steuer-abgleich.js');
  const vS = { einnahmen_km: { art: 'summe', summe: 10500, kat: 'mieten' }, nk_umlf: { art: 'belege', summe: 57.12, kat: 'bk', posten: [{ datum: '2026-11-06', betrag: 57.12, text: 'x' }] } };
  const rS = K.jahrAbgleich(vS, { jahr: 2026, heuteJahr: 2026, heute: '2026-11-23', dp: (sp) => ({ wert: sp === 'einnahmen_km' ? 12000 : 2815, eigen: false }), einstellung: { modus: 'automatisch' }, buchungen: [] });
  const zM = rS.zeilen.find((z) => z.spalte === 'einnahmen_km'), zN = rS.zeilen.find((z) => z.spalte === 'nk_umlf');
  ok(zM.aktion === 'laufend' && zM.erwartetBisHeute === 10767 && zM.abwBisHeute === -267 && !rS.auto.includes(zM), 'S16 v4033 laufendes Jahr: ViVi bis heute gegen anteilig erwartet (12.000 × 10,74/12 = 10.767), nichts übernommen');
  ok(zN.unvollstaendig && !rS.auto.includes(zN), 'S17 v4033 einzelner Beleg 57 € gegen Schätzung 2.815 €: Hinweis unvollständig, nie automatisch');
}
/* ═══ U · v4037 Ist je Jahr aus ViVi, geplante Erhöhungen ═══════════════ */
/* ═══ K · v5800 Küchenzuschlag nach ViVi und zurück (Marcel 03.12.2026) ═══════ */
kopf('K  v5800 Küchenzuschlag geht als Ausstattung „Sonstiges" mit und kommt zurück');
{
  const dK = { objart: 'MFH', str: 'A', hnr: '1', plz: '33607', ort: 'B', kp: 400000, wirtschaftlicher_uebergang: '2024-07-01',
    _mfh: { einheiten: [{ nr: '1', wfl: 60, ist: 500, status: 'vermietet', kueche_miete: 25, stellplatz_miete: 35 }, { nr: '2', wfl: 60, ist: 500, status: 'vermietet' }] } };
  const pK = mapping.nachVivi(dK, {});
  const am = pK.einheiten[0].miete.amenities || [];
  ok(am.some((x) => x.type === 'other' && x.description === 'Küche' && x.monthly_rent === 25) && am.some((x) => x.type === 'parking_space' && x.monthly_rent === 35),
    'K1 Küche 25 € als amenity other „Küche“ neben dem Stellplatz 35 € (' + JSON.stringify(am) + ')');
  ok(!pK.hinweise.some((h) => /Küchenzuschlag/.test(h)) && pK.vorschau.some((v) => /Küche 25/.test(JSON.stringify(v))), 'K2 kein Hinweis „geht nicht mit“ mehr, die Vorschau nennt die Küche');
  const rK = { id: 'r1', unit_id: 'u1', occupancy_type: 'rented', rental_start: '2024-07-01', rent: 500, amenities: [{ type: 'parking_space', monthly_rent: 35 }, { type: 'other', description: 'Küche', monthly_rent: 25 }, { type: 'other', description: 'Keller', monthly_rent: 10 }] };
  ok(mapping.kuecheMiete(rK) === 25 && mapping.stellplatzMiete(rK) === 35, 'K4 Rückweg: Küche 25 (nur „Küche“, nicht der Keller), Stellplatz 35 getrennt');
  ok(mapping.mieteImMonat(rK, null, '2025-01-01') === 560 && mapping.mieteImMonat(rK, null, '2025-01-01', true) === 500, 'K5 Jahresmiete mit Küche und Stellplatz 560, kalt 500');
  dK._mfh.einheiten[0].kueche_miete = 0; dK.ze_kueche_monat = 40;
  ok(mapping.nachVivi(dK, {}).hinweise.some((h) => /Küchenzuschlag von 40/.test(h)), 'K6 Küche nur am Objekt ohne Wohnung: Hinweis bleibt');
  const dE = { objart: 'ETW', str: 'A', hnr: '1', plz: '33607', ort: 'B', kp: 300000, wirtschaftlicher_uebergang: '2025-04-01', nkm: 950, wfl: 70, ze_kueche_monat: '30' };
  const amE = mapping.nachVivi(dE, {}).einheiten[0].miete.amenities || [];
  ok(amE.some((x) => x.type === 'other' && x.monthly_rent === 30), 'K7 Einzelobjekt: ze_kueche_monat 30 € geht als Küche mit');
  const VM = lies('backend/src/services/vivi/viviMapping.js');
  ok(/setze\(P \? P \+ 'kueche_miete' : 'ze_kueche_monat', kueR, rq\)/.test(VM) && /'stellplatz_miete', 'kueche_miete'\]\.forEach/.test(VM), 'K8 Import setzt kueche_miete je Einheit bzw. ze_kueche_monat am Objekt');
}
kopf('U  v4037 Ist je Jahr aus dem Mietverlauf, geplante Erhöhungen');
{
  const r1 = { id: 'r1', unit_id: 'u1', occupancy_type: 'rented', rental_start: '2021-05-01', rent: 620, amenities: [{ type: 'parking_space', monthly_rent: 40 }] };
  const h1 = { start_state: { rent: 520, utility: 180 }, rent_changes: [
    { id: 'a', effective_date: '2025-12-01', status: 'active', previous_rent: 520, new_rent: 570 },
    { id: 'b', effective_date: '2026-11-01', status: 'active', previous_rent: 570, new_rent: 620 },
    { id: 'c', effective_date: '2027-03-01', status: 'scheduled', previous_rent: 620, new_rent: 650 }] };
  const ij = mapping.istJahreAus([r1], { r1: h1 }, '2024-03-01', '2026-11-23');
  ok(ij['2024'] && ij['2024'].miete === 5600 && ij['2024'].kalt === 5200 && ij['2024'].monate === 10, 'U1 Kaufjahr 2024 ab Übergang 01.03.: 10 × (520 + 40) = 5.600 €, kalt ohne Stellplatz 5.200 € (' + (ij['2024'] && ij['2024'].miete) + ')');
  ok(ij['2025'] && ij['2025'].miete === 6770, 'U2 2025: 11 × 560 + 1 × 610 = 6.770 € (' + (ij['2025'] && ij['2025'].miete) + ')');
  ok(!ij['2026'], 'U3 das laufende Jahr steht nicht in den Ist-Jahren');
  const alt = { id: 'r0', unit_id: 'u1', occupancy_type: 'rented', rental_start: '2019-01-01', rental_end: '2025-06-30', rent: 500 };
  const neu = { id: 'r2', unit_id: 'u1', occupancy_type: 'rented', rental_start: '2025-09-01', rent: 600 };
  const ij2 = mapping.istJahreAus([alt, neu], {}, '2024-01-01', '2026-11-23');
  ok(ij2['2025'].miete === 6 * 500 + 4 * 600 && ij2['2025'].monate_vermietet === 10, 'U4 Mieterwechsel mit Leerstand Juli und August 2025: 6 × 500 + 4 × 600 = 5.400 € (' + ij2['2025'].miete + ')');
  const g = mapping.geplanteAus(h1, '2026-11-23');
  ok(g.length === 1 && g[0].datum === '2027-03-01' && g[0].auf === 650 && g[0].geplant === true, 'U5 geplante Erhöhung 01.03.2027 auf 650 € als eigene Liste');
  ok(mapping.erhoehungenAus(h1, '2026-11-23').length === 2, 'U6 die geplante zählt nicht als wirksame Erhöhung');
}
/* ═══ V · v4040 Reiter ViVi: Bewirtschaftung aus dem Steuerjahr, Reiter nur verknüpft ═══ */
kopf('V  v4040 Reiter ViVi, Bewirtschaftung Ist heute aus dem Steuerjahr');
{
  const S = steuerEntwurf;
  const roh = { income: [], expenses: [
    { zeile: '73-75', label: 'Umgelegte Betriebskosten', amount: 2252 }, { zeile: '76-78', label: 'Nicht umgelegte Kosten', amount: 1200 }] };
  const det = { '73-75': { items: [{ group: 'Testbeleg Hausgeld 2025 (umlagefähig 2.040, nicht umlagefähig 1.200) (Vorauszahlung)', label: 'Zahlung vom 15.12.2025', amount: 2040 },
      { label: 'Grundsteuer (Testbeleg Grundsteuer 2025)', date: '15.07.2025', amount: 212 }] },
    '76-78': { items: [{ group: 'WEG Abrechnung (nicht umlagefähig)', label: 'Zahlung vom 15.12.2025', amount: 1200 }] } };
  const w = S.ausJahr(roh, det);
  ok(w.nk_umlf && w.nk_umlf.posten[0].datum === '2025-12-15', 'V1b Posten ohne date: Datum aus „Zahlung vom 15.12.2025“');
  ok(w.nk_umlf && w.nk_umlf.posten[0].text.indexOf('Hausgeld') >= 0, 'V1 aufgeteilter Kontoumsatz: der Posten trägt die Beschreibung (group), nicht nur „Zahlung vom …“');
  const fe = {}; Object.keys(w).forEach((sp) => { fe[S.feldId(2025, sp)] = w[sp]; });
  const bw = S.bewirtschaftungAus(fe, 2025, 12);
  ok(bw.hg_ul && bw.hg_ul.wert === 2040 && bw.grundsteuer && bw.grundsteuer.wert === 212 && bw.hg_nul && bw.hg_nul.wert === 1200,
    'V2 Hausgeld umlagefähig 2.040, Grundsteuer 212, Hausgeld nicht umlagefähig 1.200 aus den Posten (' + JSON.stringify(bw) + ')');
  const ohne = S.bewirtschaftungAus({ [S.feldId(2025, 'nk_umlf')]: { summe: 99, posten: [{ text: 'Wartung Heizung', betrag: 99 }] } }, 2025, 12);
  ok(!Object.keys(ohne).length, 'V3 Gegenprobe: ein Posten ohne Hausgeld oder Grundsteuer wird kein Feld');
  const halb = S.bewirtschaftungAus(fe, 2025, 6);
  ok(halb.hg_ul.wert === 4080, 'V4 Kaufjahr mit 6 Monaten: auf 12 Monate hochgerechnet');
  const j1 = S.bewirtschaftungsJahr('2024-03-01', Date.parse('2026-11-23'), [2024, 2025, 2026]);
  const j2 = S.bewirtschaftungsJahr('2025-08-01', Date.parse('2026-11-23'), [2025, 2026]);
  ok(j1 && j1.jahr === 2025 && j1.monate === 12 && j2 && j2.jahr === 2025 && j2.monate === 5, 'V5 Jahr der Bewirtschaftung: letztes volles Jahr nach dem Kauf, sonst Kaufjahr anteilig');
  const quelle = (f) => lf(fs.readFileSync(P(f), 'utf8'));
  const pa = quelle('frontend/js/pilot-analyse-v4.js'), vr = quelle('frontend/js/vivi-reiter.js');
  ok(/bestand && window\.DpViviReiter && window\.DpViviReiter\.sichtbar\(\)/.test(pa) && /add\('vivi', 'ViVi'/.test(pa), 'V6 Pilot-Analyse: Reiter ViVi nur im Bestand und nur, wenn sichtbar()');
  ok(/function sichtbar\(\) \{[^}]*verknuepft[^}]*!einsteiger\(\)/.test(vr), 'V7 sichtbar(): nur verknüpft und nicht Einsteiger');
  ok(/S\.uebernehmen\(j, zeilen, false\)/.test(vr) && /JB\.festSetzen\(j, \['miete', 'steuer'\], true\)/.test(vr) && !/dpSteuerSetzen|dpWkUebernehmen/.test(vr),
    'V8 Reiter schreibt nur über die vorhandenen Kerne (DpViviSteuer.uebernehmen, DpJahresbuch.festSetzen), keine eigene Steuerschreibung');
  ok(/z\.aktion = 'zusatz'/.test(vr) && /Math\.abs\(z\.abw \+ ze \* m\) < 1/.test(vr), 'V10 Mieteinnahmen: Abweichung = Zusatzeinnahmen, die ViVi nicht führt, wird nicht übernommen (2026-1052: 12 × 90 €)');
  const dn = quelle('backend/src/services/vivi/viviDienst.js');
  ok(/steuer\.bewirtschaftungAus\(st\._felder/.test(dn) && /delete st\._felder/.test(dn), 'V9 abrufen: Bewirtschaftung aus dem gelesenen Steuerjahr, _felder geht nicht an den Browser');
}
/* ═══ N · Nebenkosten-Vorauszahlung nach ViVi (v4042, Marcel 23.11.2026 „setz alles um“) ═══════════════
   Dieselbe Mietänderung wie die Mieterhöhung (utility_adjustment + new_utility_costs), Vorschau zuerst, Anlegen nur
   mit bestaetigt === true. Gemessen an der Spezifikation, am echten Client (Felder) und am echten Dienst mit Attrappe. */
{
  ok(/utility_adjustment/.test(JSON.stringify(SPEC)) && /new_utility_costs/.test(JSON.stringify(SPEC)) && viviClient.MIETAENDERUNG_FELDER.includes('new_utility_costs'),
    'N1 Spezifikation kennt utility_adjustment und new_utility_costs, der Client lässt new_utility_costs durch (kein neuer Schreibpfad)');
  ok(dienst.MIET_ART.nk && dienst.MIET_ART.nk[0] === 'utility_adjustment' && dienst.MIET_ART.nk[1] === '§ 560 BGB', 'N2 Art nk = utility_adjustment, § 560 BGB');
  const lauf = async (opt, rental) => {
    const log = [], prot = [];
    const r0 = Object.assign({ id: 'r1', unit_id: 'u1', rent: 570, monthly_utility_costs: 180, occupancy_type: 'rented', rental_start: '2024-03-01' }, rental || {});
    const cl = { zaehler: { anfragen: 0, bremse429: 0 },
      get: async (pf) => { log.push(['GET', pf]); return { data: /rental-units$/.test(pf) ? [r0] : [{ id: 'u1' }] }; },
      mietaenderungVorschau: async (pf, b) => { log.push(['VORSCHAU', pf, b]); return { data: { effective_date: b.effective_date } }; },
      mietaenderungAnlegen: async (pf, b) => { log.push(['ANLEGEN', pf, b]); return { data: { id: 'rch_1' } }; } };
    dienst._setzeDeps({ speicher: { verknuepfung: async () => ({ anlage_status: 'fertig', vivi_objekt_id: 'prj_1', vivi_ids: { einheiten: { e0: { index: 0, unit_id: 'u1' } } } }), protokoll: async (x) => { prot.push(x); },
      idsSpeichern: async () => {}, werteLesen: async () => [] }, jetzt: () => Date.parse('2026-11-23T10:00:00Z'), testbetrieb: async () => false, client: () => cl, creds: { getSecret: async () => 'x' } });
    let r = null, e = null;
    try { r = await dienst.mieterhoehung(USER, 'o1', Object.assign({ client: cl }, opt)); } catch (x) { e = x; }
    return { r, e, log, prot };
  };
  let L = await lauf({ art: 'nk', neue_nk: 205, datum: '2027-01-01', vorschau: true });
  const vb = L.log.find((x) => x[0] === 'VORSCHAU');
  ok(L.r && vb && /\/rental-units\/r1\/rent-changes\/preview$/.test(vb[1]) && vb[2].adjustment_type === 'utility_adjustment' && vb[2].new_utility_costs === 205 && !('new_rent' in vb[2]) && vb[2].legal_basis === '§ 560 BGB'
    && !L.log.some((x) => x[0] === 'ANLEGEN') && L.r.nk_bisher === 180 && L.prot[0] && L.prot[0].art === 'mietaenderung_vorschau',
    'N3 Vorschau: an …/rent-changes/preview, utility_adjustment, new_utility_costs 205, keine Kaltmiete, nichts angelegt, Protokoll mietaenderung_vorschau' + (L.e ? ' (' + L.e.message + ')' : ''));
  L = await lauf({ art: 'nk', neue_nk: 205, datum: '2027-01-01' });
  ok(L.e && L.e.code === 'nicht_bestaetigt' && !L.log.length, 'N4 Anlegen ohne Bestätigung: abgewiesen, keine Anfrage an ViVi');
  L = await lauf({ art: 'nk', neue_nk: 180.2, datum: '2027-01-01', vorschau: true });
  ok(L.e && L.e.code === 'keine_aenderung' && !L.log.some((x) => x[0] === 'VORSCHAU'), 'N5 gleiche Vorauszahlung wie heute (180): abgewiesen');
  L = await lauf({ art: 'nk', neue_nk: 150, datum: '2027-01-01', vorschau: true });
  ok(L.r && L.log.some((x) => x[0] === 'VORSCHAU' && x[2].new_utility_costs === 150), 'N6 Senkung der Vorauszahlung ist erlaubt (180 → 150)');
  L = await lauf({ art: 'nk', datum: '2027-01-01', vorschau: true });
  ok(L.e && L.e.code === 'nk_fehlt', 'N7 ohne neue Vorauszahlung: abgewiesen');
  L = await lauf({ art: 'nk', neue_nk: 205, datum: '2027-01-01', bestaetigt: true });
  const an = L.log.find((x) => x[0] === 'ANLEGEN');
  ok(an && /\/rental-units\/r1\/rent-changes$/.test(an[1]) && an[2].new_utility_costs === 205 && L.prot.some((x) => x.art === 'mietaenderung'), 'N8 mit Bestätigung: genau eine Anlage an …/rent-changes, Protokoll mietaenderung');
  L = await lauf({ art: '558', neue_miete: 600, datum: '2027-01-01', vorschau: true });
  const mv = L.log.find((x) => x[0] === 'VORSCHAU');
  ok(mv && mv[2].new_rent === 600 && !('new_utility_costs' in mv[2]) && mv[2].adjustment_type === 'increase', 'N9 Gegenprobe Mieterhöhung unverändert: new_rent ohne Nebenkosten');
  {
    let gesendet = null;
    const cl3 = viviClient.erzeugen('test-token-12345', { fetch: async (u, o) => { gesendet = { u, o }; return { status: 200, json: async () => ({ data: {} }) }; } });
    await cl3.mietaenderungVorschau('/projects/prj_1/rental-units/r1/rent-changes/preview', { effective_date: '2027-01-01', adjustment_type: 'utility_adjustment', new_utility_costs: 205, monthly_utility_costs: 1, tenant_id: 'x' });
    const k = gesendet ? Object.keys(JSON.parse(gesendet.o.body)).sort().join(',') : '';
    ok(k === 'adjustment_type,effective_date,new_utility_costs', 'N10 echter Client: NK-Vorschau sendet nur erlaubte Felder (' + k + ')');
  }
  const RV = lies('backend/src/routes/vivi.js'), nkj = lies('frontend/js/vivi-nk-anpassung.js'), md = lies('frontend/js/miete-demo.js'), vr2 = lies('frontend/js/vivi-reiter.js'), ix = lies('frontend/index.html');
  const nkRoute = RV.slice(RV.indexOf("'/objekt/:id/nk-anpassung'"));
  ok(/router\.post\('\/objekt\/:id\/nk-anpassung', bremse/.test(RV) && /art: 'nk'/.test(nkRoute) && /b\.bestaetigt !== true\) return res\.status\(400\)/.test(nkRoute) && RV.indexOf('router.use(viviZugang.sperre())') >= 0 && RV.indexOf('router.use(viviZugang.sperre())') < RV.indexOf('nk-anpassung'),
    'N11 Route POST /vivi/objekt/:id/nk-anpassung: hinter der Plan-Sperre vivi (v4350), Bremse, Bestätigung Pflicht, Art nk');
  ok(/\/nk-anpassung'/.test(nkj) && /fk\('vorschau'/.test(nkj) && /fk\('anlegen', 'In ViVi anlegen', 'haupt', !!\(darf && _z\.vorschauOk\)/.test(nkj) && /DpNkVorauszahlung/.test(nkj), 'N12 Fenster: erst „ViVi rechnen lassen“, „In ViVi anlegen“ erst nach der Vorschau, Soll aus DpNkVorauszahlung');
  ok(/data-md-nk=/.test(md) && /DpViviNkAnpassung\.oeffnen/.test(md) && /data-vr="w-nk"/.test(vr2) && /DpViviNkAnpassung\.oeffnen/.test(vr2) && /js\/vivi-nk-anpassung\.js\?v=v4\d{3}/.test(ix),
    'N13 Absprung im Reiter Miete und im Häuschen der Pilot-Analyse › ViVi, Datei in index.html geladen');
  /* v4120 · Marcel 23.11.2026: ViVi-Fenster im Rahmen der Einlese-Fenster, Wahl „ViVi-Wert übernehmen“, Knopf nur bei Abweichung */
  {
    const vmh = lies('frontend/js/vivi-mieterhoehung.js');
    ok(/ov\.className = 'oabi-ov dp-vmh-ov'/.test(vmh) && /class="oabi-modal dp-vmh-modal"/.test(vmh) && /class="oabi-foot" id="dp-vmh-foot"/.test(vmh)
      && /var ov = rahmen\('Mieterhöhung in ViVi anlegen'/.test(vmh) && /MV\.rahmen\('Nebenkosten-Vorauszahlung abgleichen'/.test(nkj) && !/class="btn btn-outline btn-sm" data-vnk=/.test(nkj) && !/class="btn btn-outline btn-sm" data-vmh=/.test(vmh),
      'NK1 beide ViVi-Fenster im Rahmen der Einlese-Fenster (.oabi-ov, Fuß mit .oabi-btn), keine alten Knöpfe');
    /* liste()/abweichung() echt im vm: Vorschlag 188, ViVi 180 */
    const lauf = (v, extra) => {
      const g = { document: { getElementById: () => null, addEventListener() {} }, addEventListener() {}, dispatchEvent() {},
        DpViviFelder: { lesen: () => JSON.parse(JSON.stringify(v)), einheitFeld: null }, DpNkVorauszahlung: { ausFormular: () => ({}), vorschlag: () => 188 }, _dpMfh: null };
      Object.assign(g, extra || {}); g.window = g;
      vm.runInNewContext(nkj, g);
      return g.DpViviNkAnpassung;
    };
    const basis = { verknuepft: true, felder: { nk_vorauszahlung: '180' }, eigen: {} };
    const a0 = lauf(basis).abweichung(null);
    ok(a0 && a0.vivi === 180 && a0.ziel === 188 && a0.quelle === 'vorschlag', 'NK2 ohne Wahl: ViVi 180 gegen Vorschlag 188 ist eine Abweichung');
    const a1 = lauf(Object.assign({}, basis, { vivi_gilt: { nk_vorauszahlung: true } }));
    ok(a1.abweichung(null) === null && a1.liste()[0].quelle === 'vivi' && a1.liste()[0].vorschlag === 188, 'NK3 ViVi-Wert gilt: keine Abweichung mehr, Vorschlag bleibt sichtbar');
    const a2 = lauf(Object.assign({}, basis, { eigen: { nk_vorauszahlung: '200' }, vivi_gilt: { nk_vorauszahlung: true } })).abweichung(null);
    ok(a2 && a2.ziel === 200 && a2.quelle === 'eigen', 'NK4 eigene Angabe schlägt „ViVi gilt“');
    const a3 = lauf(Object.assign({}, basis, { nk_angelegt: { nk_vorauszahlung: { wert: 188, ab: '2999-01-01' } } }));
    const a4 = lauf(Object.assign({}, basis, { nk_angelegt: { nk_vorauszahlung: { wert: 188, ab: '2000-01-01' } } }));
    ok(a3.abweichung(null) === null && a3.liste()[0].angelegt && a3.liste()[0].angelegt.wert === 188 && a4.abweichung(null) && a4.abweichung(null).abw === 8,
      'NK5 in ViVi angelegt und noch nicht wirksam: keine Abweichung, nach dem Datum wieder (ViVi führt dann den neuen Wert)');
    ok(/data-vr="nk-vergleich"/.test(vr2) && /NA\.viviGilt\(x\.id, false\)/.test(vr2) && /w\.nk \? '<div class="vr-wz vr-wn"/.test(vr2) && /mh && w\.nk \?/.test(vr2) && /if \(!a\) return '';/.test(md),
      'NK6 Knopf und NK-Zeilen nur bei Abweichung, „wieder mit DealPilot vergleichen“ nimmt die Wahl zurück');
    ok(/function neuZeichnen\(\)/.test(nkj) && /neuZeichnen\(\);\s*try \{ if \(global\.DpVivi && global\.DpVivi\.objektGeladen\)/.test(nkj) && /if \(ok\) \{ speichern\(\); neuZeichnen\(\); \}/.test(nkj),
      'NK7 nach „In ViVi angelegt“ und „ViVi-Wert übernehmen“ zeichnen Haus und Reiter Miete sofort neu (dp:vivi-stand)');
  }
  const ohneKomm = nkj.replace(/\/\*[\s\S]*?\*\//g, '');
  const kunde = (ohneKomm.match(/'[^'\n]*'/g) || []).map((t) => t.replace(/&[a-z#0-9]+;/gi, '')).filter((t) => /\s[–—]\s|;/.test(t) && /[a-zäöü]{3}/i.test(t));
  ok(!kunde.length, 'N14 Kundentext ohne Gedankenstrich und Semikolon' + (kunde.length ? ': ' + kunde.join(' | ') : ''));
  /* Doppelte Pilot-Analyse (v4042): keine zweite Hülle in #ai-mini-body, oeffnen() nimmt den sichtbaren Reiter */
  const ui = lies('frontend/js/ui.js'), sto = lies('frontend/js/storage.js');
  ok(!/_mb\.innerHTML = (html|_renderAIServerAnalysis)/.test(ui + sto) && /\['ai-content'\]\.forEach/.test(ui) && /function imSichtbaren\(sel\)/.test(vr2) && !/var p = \$\('dp-pa-vivi'\)/.test(vr2),
    'N15 Pilot-Analyse nur einmal im DOM (nicht mehr in #ai-mini-body), oeffnen() nimmt den sichtbaren Reiter');
}
/* ═══ N16–N18 · Zusatz Marcel 23.11.2026 (v4042a): Mieterhöhungs-Knopf nur mit Spielraum, Reihenfolge der Reiter,
   Jahresabgleich ohne Doppelung mit dem Reiter ViVi ═══════════════════════════════════════════════════════════ */
{
  const vm = await import('node:vm');
  const quelleMh = lies('frontend/js/vivi-mieterhoehung.js');
  const mitModell = (wohnungen) => {
    const g = { DpPotenzial: { modell: () => ({ art: 'mfh', wohnungen }) } };
    g.globalThis = g; g.window = g;
    vm.runInNewContext(quelleMh, g);
    return g.DpViviMieterhoehung;
  };
  const M = mitModell([{ i: 0, nr: 1, ist: 600, soll: { miete: 640 } }, { i: 1, nr: 2, ist: 620, soll: { miete: 620 } }, { i: 2, nr: 3, ist: 500, soll: { miete: 560, vertrag: 'index' }, index: { ok: true, naechste: { miete_neu: 515, wirksam: '2027-01' } } }]);
  ok(M.spielraum(0) === true && M.spielraum(0, 620) === true && M.spielraum(0, 640) === false && M.spielraum(1) === false && M.spielraum(2) === true && M.spielraum(2, 520) === false,
    'N16 spielraum(): 600 → 640 ja, gegen ViVi 640 nein, an der Grenze nein, Indexvertrag nur bis zur nächsten Anpassung (515)');
  const vr3 = lies('frontend/js/vivi-reiter.js'), md3 = lies('frontend/js/miete-demo.js'), mh3 = lies('frontend/js/mieterhoehungen.js');
  ok(/V\.spielraum\(D\.mfh \? w\.i : null, w\.vivi\)/.test(vr3) && /V\.spielraum\(mfh && w\.i != null \? w\.i : null\)/.test(md3) && /DpViviMieterhoehung\.spielraum\(o\.vivi\)/.test(mh3) && /Math\.max\(w\.ist \|\| 0, istZahl\(w\.vivi\)/.test(vr3),
    'N16b Knopf „Mieterhöhung in ViVi“ an allen drei Stellen nur mit Spielraum (Häuschen gegen die ViVi-Miete), Potenzial im Häuschen gegen die höhere Miete');
  const pa3 = lies('frontend/js/pilot-analyse-v4.js');
  const iU = pa3.indexOf("add('uebersicht'"), iJ = pa3.indexOf("add('jahr'"), iV = pa3.indexOf("add('vivi'");
  ok(iU > 0 && iU < iJ && iJ < iV, 'N17 Pilot-Analyse im Bestand: Übersicht, Jahresabgleich, ViVi');
  const ja3 = lies('frontend/js/jahresabgleich.js'), vst3 = lies('frontend/js/vivi-steuer-abgleich.js');
  ok(/R\.abweichungen\(z\.jahr\)/.test(ja3) && /stimmt mit ViVi überein/.test(ja3) && /knopf\('vivi-reiter'/.test(ja3) && /DpViviReiter\.oeffnen\(/.test(ja3) && /tabelleHtml\(Z, weg, L, null\)/.test(ja3)
    && /if \(!ziel \|\| !global\.DPVST_IM_JAHRESABGLEICH\) return;/.test(vst3) && /abweichungen: abweichungen/.test(vr3),
    'N18 Jahresabgleich: eine Zeile je Jahr „ViVi: n Abweichungen“ mit Absprung in den Reiter, keine Spalte und keine Steuerkarte laut ViVi mehr');
}
/* ═══ I1–I14 · v4050 · Objekte aus ViVi übernehmen (Import, Ankauf rückwirkend) ═══════════════════════════════════
   Erfundene Daten. Kauf 01.05.2023, Mieterhöhung danach (520 → 600 am 01.03.2024), eine Wohnung erst nach dem Kauf
   vermietet. Der Datensatz muss den Stand ZUM KAUFDATUM tragen, die Werte von heute kommen über den Abgleich. */
{
  kopf('I · Objekte aus ViVi übernehmen (v4050)');
  const PRJ = { id: 'prj_T1', name: 'Teststadt - Probeweg 5', type: 'multi_family_house', street: 'Probeweg', house_number: '5', postal_code: '12345', city: 'Teststadt',
    construction_year: 1965, purchase_date: '2023-05-01', purchase_price: 400000, broker: 14280, real_estate_transfer_tax: 26000, notary: 6000, land_register: 2000, other_costs: 0,
    units: [{ id: 'u1', identifier: 'WE 1 EG', unit_type: 'residential', square_meters: 60, rooms: 2, floor: 'EG' },
      { id: 'u2', identifier: 'WE 2 OG', unit_type: 'residential', square_meters: 70, rooms: 3, floor: '1. OG' },
      { id: 'u3', identifier: 'WE 3 DG', unit_type: 'residential', square_meters: 50, rooms: 2, floor: 'DG' },
      { id: 'k1', identifier: 'Keller', unit_type: 'ancillary', square_meters: 10 }] };
  const MIET = [
    { id: 'r1', unit_id: 'u1', tenant_first_name: 'Erika', tenant_last_name: 'Probefrau', tenant_email: 'probe@example.test', tenant_phone: '0000', tenant_date_of_birth: '1970-01-01',
      rent: 600, monthly_utility_costs: 150, rental_start: '2015-01-01', occupancy_type: 'rented', deposit_amount: 1560 },
    { id: 'r2', unit_id: 'u2', tenant_last_name: 'Testmann', rent: 700, monthly_utility_costs: 170, rental_start: '2020-06-01', occupancy_type: 'rented' },
    { id: 'r3', unit_id: 'u3', tenant_last_name: 'Neumieter', rent: 450, monthly_utility_costs: 120, rental_start: '2024-01-01', occupancy_type: 'rented' }];
  const VERLAUF = { r1: { start_state: { rent: 520 }, rent_changes: [{ id: 9, effective_date: '2024-03-01', previous_rent: 520, new_rent: 600, status: 'active', adjustment_type: 'comparable_rent' }] }, r2: null, r3: { start_state: { rent: 450 }, rent_changes: [] } };
  const FIN = [{ id: 'f1', name: 'Darlehen', bank_name: 'Probebank', financing_type: 'primary', financing_amount: 300000, interest_rate: 4.1, initial_repayment: 2, fixed_interest_period: 10, financing_start_date: '2023-05-01' },
    { id: 'f2', name: 'Anschluss', financing_type: 'follow_up', financing_amount: 250000, interest_rate: 3.5, financing_start_date: '2033-05-01' }];
  const JETZT = Date.parse('2026-11-23T10:00:00Z');
  const plan = mapping.importDaten({ projekt: PRJ, einheiten: PRJ.units, mietverhaeltnisse: MIET, darlehen: FIN, mietverlauf: VERLAUF }, { jetzt: JETZT });
  const d = plan.daten, E = (d._mfh && d._mfh.einheiten) || [];
  ok(plan.ok && plan.objart === 'MFH' && d._deal_won === true && d.kaufdat === '2023-05-01' && d.wirtschaftlicher_uebergang === '2023-05-01' && plan.stichtag === '2023-05-01',
    'I1 MFH aus multi_family_house, gewonnen, Kaufdatum = Übergang = Stichtag 01.05.2023');
  ok(d.kp === '400000' && d.makler_p === '3.57' && d.gest_p === '6.5' && d.notar_p === '1.5' && d.gba_p === '0.5' && d.baujahr === '1965' && d.str === 'Probeweg' && d.plz === '12345',
    'I2 Kaufpreis und Kaufnebenkosten in Prozent (3,57 / 6,5 / 1,5 / 0,5), Baujahr, Anschrift');
  ok(E.length === 3 && d.einheiten === '3' && E[0].wfl === '60' && E[0].zimmer === '2' && E[0].etage === 'EG' && E[2].lage === 'WE 3 DG',
    'I3 drei Wohnungen ohne Nebeneinheit (Keller), Fläche, Zimmer, Etage, Lage aus der ViVi-Bezeichnung');
  ok(E[0].ist === '520' && E[0].status === 'vermietet' && E[1].ist === '700' && E[2].status === 'leer' && E[2].ist == null && d.nkm === '1220' && d.wfl === '180' && d.vermstand === 'Teilweise leer',
    'I4 Stand ZUM KAUF: WE 1 mit 520 € laut Mietverlauf (heute 600), WE 3 leer (erst 2024 vermietet), Summe 1.220 €, 180 m²');
  ok(!E[0].mv_letzte_erhoehung && !(E[0].erhoehungen && E[0].erhoehungen.length), 'I5 die Erhöhung vom 01.03.2024 liegt nach dem Kauf und steht nicht im Ankauf-Stand');
  ok(d.d1 === '300000' && d.d1z === '4.1' && d.d1t === '2' && d.d1_bindj === '10' && d.bank_inst === 'Probebank' && d.d1_auszahl === '05.2023' && !d.d2,
    'I6 Darlehen I mit Ursprungsbetrag, Zins, Tilgung, Bindung, Bank, Auszahlung, Anschlussfinanzierung nicht als Darlehen II');
  const txt = JSON.stringify(plan);
  ok(!/Probefrau|Testmann|Neumieter|Erika|probe@example|1970-01-01/.test(txt), 'I7 keine Mieter-Personendaten (Name, E-Mail, Telefon, Geburtstag) im Datensatz');
  ok(plan.vivi_ids.projekt === 'prj_T1' && plan.vivi_ids.einheiten.e0.unit_id === 'u1' && plan.vivi_ids.einheiten.e2.index === 2 && plan.vivi_ids.darlehen.d1 === 'f1' && !plan.vivi_ids.darlehen.d2 && plan.vivi_ids.import.kaufdatum === '2023-05-01',
    'I8 vivi_ids: Projekt, Einheiten mit Index (wie beim Anlegen gemerkt), Darlehen d1, Kaufdatum des Imports');
  const fT = plan.fehlt_bewertung.map((x) => x.text).join(' | ');
  ok(/Zustand/.test(fT) && /Modernisierungen/.test(fT) && /Grundstücksgröße/.test(fT) && !/Miteigentumsanteil/.test(fT) && !/Wohnfläche/.test(fT) && !/Kaufpreis/.test(fT) && d.dp_stufe === undefined,
    'I9 Für die Bewertung fehlt: Zustand, Modernisierungen, Grundstück (kein MEA beim Haus), Wohnfläche und Kaufpreis sind da, kein Detailgrad am Objekt (gilt je Nutzer)');
  /* ETW mit Erhöhung VOR dem Kauf */
  const pE = mapping.importDaten({ projekt: { id: 'prj_E', type: 'apartment', street: 'Probeweg', house_number: '7', postal_code: '12345', city: 'Teststadt', purchase_date: '2024-03-01', purchase_price: 150000,
      units: [{ id: 'w1', identifier: 'Wohnung', unit_type: 'residential', square_meters: 68, rooms: 3, floor: '2. OG' }] },
    einheiten: null, mietverhaeltnisse: [{ id: 'q1', unit_id: 'w1', rent: 620, rental_start: '2019-01-01', occupancy_type: 'rented', monthly_utility_costs: 180 }],
    darlehen: [], mietverlauf: { q1: { start_state: { rent: 520 }, rent_changes: [{ id: 1, effective_date: '2022-07-01', previous_rent: 520, new_rent: 560, status: 'active' }, { id: 2, effective_date: '2025-12-01', previous_rent: 560, new_rent: 620, status: 'active' }] } } }, { jetzt: JETZT });
  const dE = pE.daten;
  ok(pE.objart === 'ETW' && dE.nkm === '560' && dE.wfl === '68' && dE.etage === '2' && dE.zimmer === '3' && dE.mv_letzte_erhoehung === '2022-07-01' && !dE._mfh && dE.vermstand === 'Vollvermietet'
    && Array.isArray(dE._erhoehungen) && dE._erhoehungen.length === 1 && /Miteigentumsanteil/.test(pE.fehlt_bewertung.map((x) => x.text).join()),
    'I10 ETW: Miete zum Kauf 560 € (vor der Erhöhung 2025 auf 620), letzte Erhöhung 01.07.2022, Etage, Zimmer, MEA fehlt');
  ok(!mapping.importDaten({ projekt: { id: 'x', type: 'other', units: [] } }, { jetzt: JETZT }).ok, 'I11 Gegenprobe: unbekannte Objektart wird nicht angelegt');
  { const r16 = mapping.importDaten({ projekt: { id: 'p', type: 'multi_family_house', purchase_date: '2024-12-23', units: [{ id: 'u', identifier: 'WE 3 · EG rechts', unit_type: 'residential', square_meters: 61, floor: 'EG rechts' }, { id: 'v', identifier: 'Laden', unit_type: 'commercial', square_meters: 40 }, { id: 'w', identifier: 'WE 5', unit_type: 'residential', square_meters: 50 }] },
      mietverhaeltnisse: [{ id: 'r', unit_id: 'u', rent: 561, rental_start: '2023-01-01', last_rent_increase: '2026-01-01', occupancy_type: 'rented' }, { id: 's', unit_id: 'w', rent: 500, rental_start: '2020-01-01', last_rent_increase: '2023-06-01', occupancy_type: 'rented' }] }, { jetzt: JETZT });
    const e16 = r16.daten._mfh.einheiten;
    ok(e16[0].nr === '3' && e16[0].lage === 'EG rechts' && !e16[0].mv_letzte_erhoehung && e16[1].art === 'gewerbe' && e16[2].mv_letzte_erhoehung === '2023-06-01',
      'I16 „WE 3 · EG rechts“ wieder in Nummer und Lage getrennt, Erhöhung nach dem Kauf (ohne Mietverlauf) nicht im Ankauf, davor schon, Gewerbe erkannt'); }
  /* Bewirtschaftung zum Kauf: erstes volles Jahr nach dem Kaufjahr, nicht hochgerechnet */
  const zeilen = [
    { feld: 'steuer.2023.nk_umlf', jahr: 2023, wert: { summe: 900, posten: [{ text: 'Hausgeld (WEG)', betrag: 900 }] } },
    { feld: 'steuer.2024.nk_umlf', jahr: 2024, wert: { summe: 2252, posten: [{ text: 'Hausgeld (WEG)', betrag: 2040 }, { text: 'Grundsteuer', betrag: 212 }] } },
    { feld: 'steuer.2024.nk_n_umlf', jahr: 2024, wert: { summe: 1200, posten: [{ text: 'Hausgeld (WEG) nicht umlagefähig', betrag: 1200 }] } }];
  const bw = dienst.bewirtschaftungZumKauf(zeilen, '2023-05-01', JETZT);
  const bw2 = dienst.bewirtschaftungZumKauf(zeilen.slice(0, 1), '2023-05-01', JETZT);
  ok(bw && bw.jahr === 2024 && bw.felder.hg_ul === '2040' && bw.felder.hg_nul === '1200' && bw.felder.grundsteuer === '212' && bw2 && bw2.jahr === 2023 && bw2.felder.hg_ul === '900',
    'I12 Bewirtschaftung zum Kauf aus dem ersten vollen Jahr (2024: 2.040 / 1.200 / 212), sonst Kaufjahr ohne Hochrechnung (900)');
  /* importieren(): nur GET bei ViVi, Objekt angelegt, Verknuepfung 'importiert', doppelt = 409 */
  const anfragen = [], angelegt = [], verkn = {}, werte = {};
  const cl = { zaehler: { anfragen: 0, bremse429: false }, get: async (pfad) => {
    cl.zaehler.anfragen++; anfragen.push('GET ' + pfad);
    if (pfad === '/projects/prj_T1') return { data: PRJ };
    if (pfad === '/projects/prj_T1/rental-units') return { data: MIET };
    if (pfad === '/projects/prj_T1/financings') return { data: FIN };
    if (pfad === '/projects/prj_T1/financing-schedule') return { data: [] };
    const m = /^\/projects\/prj_T1\/rental-units\/(\w+)\/rent-history$/.exec(pfad); if (m) return { data: VERLAUF[m[1]] };
    if (pfad === '/projects') return { data: [{ id: 'prj_T1', name: PRJ.name, type: PRJ.type }, { id: 'prj_X', name: 'schon da' }] };
    return { data: [] };
  }, post: async () => { throw new Error('POST verboten'); } };
  const sp = {
    verknuepfteViviIds: async () => Object.values(verkn).map((v) => v.vivi_objekt_id).concat(['prj_X']),
    importVerknuepfen: async (u, o, vid, acc, ids) => { if (Object.values(verkn).some((v) => v.vivi_objekt_id === vid)) return null; verkn[o] = { object_id: o, user_id: u, vivi_objekt_id: vid, vivi_ids: ids, herkunft: 'importiert', anlage_status: 'fertig' }; return verkn[o]; },
    verknuepfung: async (u, o) => verkn[o] || null,
    objektHolen: async (u, o) => { const x = angelegt.find((a) => a.id === o); return x ? { id: o, data: x.data } : null; },
    objektDatenErgaenzen: async (u, o, patch) => { const x = angelegt.find((a) => a.id === o); Object.assign(x.data, patch); },
    werteSchreiben: async (o, f) => { werte[o] = f; }, werteErgaenzen: async () => {}, werteLesen: async () => [], steuerSchreiben: async () => {},
    einstellungLesen: async () => ({ modus: 'aus' }), abrufFehler: async () => {}, protokoll: async () => {}, loesen: async () => true
  };
  dienst._setzeDeps({ speicher: sp, creds: { getSecret: async () => 'tok' }, client: () => cl, jetzt: () => JETZT, schlafen: async () => {}, testbetrieb: async () => false,
    objekte: { create: async (u, { data }) => { const id = '00000000-0000-4000-8000-00000000000' + (angelegt.length + 1); angelegt.push({ id, data }); return { id, seq_no: '2026-0' + (90 + angelegt.length) }; } } });
  const liste = await dienst.importierbar('u-1', null);
  ok(liste.objekte.length === 1 && liste.objekte[0].vivi_id === 'prj_T1' && liste.objekte[0].einheiten === 3 && liste.objekte[0].vermietet_heute === 3 && liste.objekte[0].miete_heute === 1750 && liste.objekte[0].importierbar,
    'I13 Liste: nur das noch nicht verknüpfte ViVi-Objekt, 3 Einheiten, heute 3 vermietet, Miete heute 1.750 €');
  const r = await dienst.importieren('u-1', 'prj_T1', null);
  const w = werte[r.objekt_id] || {};
  let doppelt = null; try { await dienst.importieren('u-1', 'prj_T1', null); } catch (e) { doppelt = e; }
  ok(r.ok && angelegt.length === 1 && angelegt[0].data.nkm === '1220' && verkn[r.objekt_id].herkunft === 'importiert' && w['einheit.0.ist'] && w['einheit.0.ist'].wert === 600 && w['einheit.2.status'].wert === 'vermietet'
    && anfragen.every((x) => /^GET /.test(x)) && doppelt && doppelt.status === 409 && angelegt.length === 1,
    'I14 importieren(): Objekt mit dem Stand zum Kauf angelegt, Verknüpfung „importiert“, Abgleich liefert heute (WE 1 600 €, WE 3 vermietet), nur GET, zweiter Import 409 ohne zweites Objekt');
  const vi = lies('frontend/js/vivi-import.js'), vj = lies('frontend/js/vivi.js'), rt = lies('backend/src/routes/vivi.js');
  ok(/DpViviImport\.vorAnwenden\(key, r\)/.test(vj) && /herkunft === 'importiert'/.test(vj) && /A\.festschreiben\(kauf\)/.test(vi) && /Rückwirkend aus ViVi zum/.test(vi) && /DpSteuerGrundlagen/.test(vi)
    && /router\.get\('\/importierbar', bremse/.test(rt) && /router\.post\('\/importieren', bremse/.test(rt) && !/[–;](?=[^']*'\s*\+?)/.test((vi.match(/'[^'\n]*(?:übernehm|Bewertung|Ankauf)[^'\n]*'/g) || []).join('')),
    'I15 Browser: erst Ankauf zum Kaufdatum festschreiben (nach den Steuergrundlagen), dann die Werte von heute, Routen hinter Bremse, Kundentext ohne Gedankenstrich und Semikolon');
  dienst._setzeDeps(null);
}
/* ═══ G1–G6 · v4050 · Grundregel ViVi (Marcel 23.11.2026): beim Anlegen so voll wie möglich, danach Stammdaten in beiden
   Richtungen nie mehr überschreiben, der Abgleich zieht nur Zahlen, Änderungen in ViVi nur als Hinweis ═══════════════ */
{
  kopf('G · Grundregel ViVi: Stammdaten nur beim Anlegen (v4050)');
  const P0 = { id: 'p', type: 'multi_family_house', street: 'Probeweg', house_number: '5', postal_code: '12345', city: 'Teststadt', construction_year: 1965, purchase_date: '2023-05-01', purchase_price: 400000, broker: 14280,
    units: [{ id: 'u1', identifier: 'WE 1 · EG', unit_type: 'residential', square_meters: 62, floor: 'EG' }, { id: 'u2', identifier: 'WE 2 · OG', unit_type: 'residential', square_meters: 70, floor: 'OG' }] };
  const M0 = [{ id: 'r1', unit_id: 'u1', rent: 600, monthly_utility_costs: 150, rental_start: '2015-01-01', occupancy_type: 'rented' }];
  const ids0 = { einheiten: { e0: { index: 0, unit_id: 'u1' }, e1: { index: 1, unit_id: 'u2' } } };
  const ab = mapping.ausVivi({ projekt: P0, einheiten: P0.units, mietverhaeltnisse: M0 }, { vivi_ids: ids0, mitEinheiten: true, objart: 'MFH', jetzt: Date.parse('2026-11-23T10:00:00Z') });
  const an = mapping.ausVivi({ projekt: P0, einheiten: P0.units, mietverhaeltnisse: M0 }, { vivi_ids: ids0, mitEinheiten: true, objart: 'MFH', jetzt: Date.parse('2026-11-23T10:00:00Z'), stammdaten: true });
  const stammIn = (F) => Object.keys(F).filter((k) => mapping.istStamm(k));
  ok(stammIn(ab.felder).length === 0 && ab.felder['einheit.0.ist'] && ab.felder['einheit.0.nk_vorauszahlung'] && ab.info.stamm.str === 'Probeweg' && ab.info.stamm['einheit.0.wfl'] === 62 && ab.info.stamm_einheiten === 2
    && stammIn(an.felder).length >= 6 && an.felder.kp && an.felder['einheit.0.wfl'],
    'G1 Abgleich: keine Stammdaten in den Feldern (Anschrift, Baujahr, Kaufdaten, Flächen), nur Zahlen (Miete, NK), Stammdaten nur zum Vergleich, beim Anlegen aus ViVi alle');
  const dDP = { str: 'probeweg', hnr: '5', plz: '12345', ort: 'Teststadt', baujahr: '1965', kp: '400000', makler_p: '3.57', wirtschaftlicher_uebergang: '2023-05-01',
    _mfh: { einheiten: [{ nr: '1', wfl: '60' }, { nr: '2', wfl: '70' }, { nr: '3', wfl: '40' }] } };
  const A = mapping.stammAenderungen(ab.info.stamm, dDP, ab.info.stamm_einheiten);
  ok(A.length === 2 && A[0].feld === 'einheit.0.wfl' && A[0].dealpilot === '60' && A[0].vivi === 62 && A[0].uebernehmbar && /Fläche WE 1/.test(A[0].wort)
    && A[1].feld === '_einheiten' && A[1].vivi === 2 && A[1].dealpilot === 3 && !A[1].uebernehmbar,
    'G2 Hinweis „In ViVi geändert“: Fläche WE 1 60 → 62 m² übernehmbar, Zahl der Einheiten nur als Hinweis, gleiche Anschrift (Groß/klein) und gleiche Zahlen ohne Hinweis');
  const vd = lies('backend/src/services/vivi/viviDienst.js');
  const ohneFilter = vd.replace("else if (mapping.istStamm(z.feld)) return;", '');
  ok(/mapping\.stammAenderungen\(erg\.info\.stamm, o\.data/.test(vd) && /else if \(mapping\.istStamm\(z\.feld\)\) return;/.test(vd) && ohneFilter !== vd,
    'G3 abrufen() meldet Abweichungen statt zu setzen, werte() gibt Stammdaten älterer Abrufe nicht mehr als gebundene Felder aus (Gegenprobe: ohne Filter rot)');
  const ve = lies('frontend/js/vivi-felder.js'), vr = lies('frontend/js/vivi-reiter.js');
  ok(!/var EINHEIT_FELDER = \['wfl'/.test(ve) && /EINHEIT_FELDER = \['ist'/.test(ve) && /function stammHtml\(st\)/.test(vr) && /data-vr="stamm"/.test(vr) && /In ViVi geändert/.test(vr) && /stammHtml\(st\)\s*\r?\n?\s*\+ '<div class="vr-jahre"/.test(vr),
    'G4 Fläche der Wohnung nicht mehr ausgegraut, Reiter ViVi zeigt die Änderungen oben mit „übernehmen“ (nur auf Klick)');
  const voll = mapping.nachVivi({ objart: 'MFH', str: 'Probeweg', hnr: '5', plz: '12345', ort: 'Teststadt', kp: '400000', wirtschaftlicher_uebergang: '2023-05-01', d1: '300000', d1z: '4', d1t: '2', d1_bindj: '10', d1_auszahl: '05.2023', d1_kurs: '98', d1_tf_mon: '6', d1_st_pct: '5',
    _mfh: { einheiten: [{ nr: '1', wfl: '60', ist: '540', status: 'vermietet', mv_beginn: '2020-01-01', nk_vorauszahlung: '150', ziel_qm: '10,5' }] } }, { musterAnschrift: false });
  const m1 = voll.einheiten[0].miete, f1 = voll.darlehen[0].body;
  ok(voll.projekt.name === 'Teststadt - Probeweg 5 - Mehrfamilienhaus' && m1.target_rent === 630 && f1.disagio_amount === 6000 && f1.repayment_free_months === 6 && f1.special_repayment_allowed === true && f1.special_repayment_max_percent === 5
    && !pruefeSchema(voll.projekt, rumpfSchema('POST', '/projects'), 'p').length && !pruefeSchema(f1, rumpfSchema('POST', '/projects/{project}/financings'), 'f').length,
    'G5 Anlegen so voll wie möglich: Anzeigename Ort, Straße, Art, Zielmiete 10,50 × 60 = 630 €, Disagio aus Kurs 98 % (6.000 €), 6 tilgungsfreie Monate, Sondertilgung 5 %, passt zum Schema');
  const leer = mapping.nachVivi({ objart: 'ETW', str: 'Probeweg', hnr: '5', plz: '12345', ort: 'Teststadt', kp: '100000', wirtschaftlicher_uebergang: '2023-05-01', nkm: '500', wfl: '50', d1: '80000', d1z: '4', d1t: '2' }, { musterAnschrift: true });
  ok(!leer.projekt.name && !('target_rent' in leer.einheiten[0].miete) && !('disagio_amount' in leer.darlehen[0].body), 'G6 Gegenprobe: Musteranschrift ohne Anzeigename, ohne Zielbild keine Zielmiete, ohne Kurs kein Disagio');
}
/* ═══ V · v4210 Mietverlauf beim Anlegen (Befund B2/B3, Testobjekt 2026-1188, Muster) ═══════════════ */
kopf('MV Mietverlauf beim Anlegen: frühere Verträge und Mieterhöhungen, Abdeckung');
{
  const dV = { objart: 'MFH', str: 'Probeweg', hnr: '8', plz: '12345', ort: 'Teststadt', kp: '465000', wirtschaftlicher_uebergang: '2021-02-01', d1: '372000', d1z: '1.15', d1t: '2',
    _mfh: { einheiten: [
      { nr: '1', wfl: '62', ist: '560', status: 'vermietet', mv_beginn: '2014-05-01', erhoehungen: [{ datum: '2022-04-01', art: '558', von: 470, auf: 520 }, { datum: '2024-04-01', art: '558', von: 520, auf: 560 }] },
      { nr: '3', wfl: '70', ist: '650', status: 'vermietet', mv_beginn: '2024-04-01', erhoehungen: [{ datum: '2022-04-01', art: '558', von: 480, auf: 530 }, { datum: '2024-04-01', art: 'neuvermietung', auf: 650 }],
        mv_historie: [{ mv_beginn: '2012-03-01', kaltmiete: '530', abgelegt_am: '2023-12-31', nk_vorauszahlung: '200' }] },
      { nr: '5', wfl: '55', status: 'leer', erhoehungen: [{ datum: '2022-09-01', art: '558', von: 400, auf: 440 }],
        mv_historie: [{ mv_beginn: '2019-06-01', kaltmiete: '440', abgelegt_am: '2025-08-31', nk_vorauszahlung: '160' }] },
      { nr: '6', wfl: '40', ist: '300', status: 'vermietet', mv_beginn: '2015-01-01', mv_historie: [{ mv_beginn: '2010-01-01', kaltmiete: '250', abgelegt_am: '2026-05-01' }] }
    ] } };
  const pv = mapping.nachVivi(dV, { platzhalterNamen: true });
  const [e1, e3, e5, e6] = pv.einheiten;
  ok(e1.miete.rent === 470 && e1.miete.aenderungen.length === 2 && e1.miete.aenderungen[0].effective_date === '2022-04-01' && e1.miete.aenderungen[1].new_rent === 560
    && e1.miete.aenderungen[0].adjustment_type === 'increase' && e1.miete.aenderungen[0].legal_basis === '§ 558 BGB',
    'MV1 heutiger Vertrag: Anfangsmiete 470 € ab 2014, dann Erhöhungen 01.04.2022 auf 520 € und 01.04.2024 auf 560 € (§ 558) statt 560 € seit 2014');
  ok(e3.fruehere && e3.fruehere.length === 1 && e3.fruehere[0].rental_type === 'past' && e3.fruehere[0].rental_end === '2023-12-31' && e3.fruehere[0].rent === 480
    && e3.fruehere[0].aenderungen.length === 1 && e3.fruehere[0].aenderungen[0].new_rent === 530 && e3.miete.rent === 650 && !e3.miete.aenderungen,
    'MV2 Mieterwechsel: früherer Vertrag 2012 bis 31.12.2023 (480 €, ab 04/2022 530 €) als past, Neuvermietung 650 € ist der Beginn des neuen Vertrags, keine Mietänderung');
  ok(!e5.miete && e5.fruehere && e5.fruehere[0].rental_end === '2025-08-31' && e5.fruehere[0].rent === 400 && e5.fruehere[0].aenderungen[0].new_rent === 440,
    'MV3 heute leere Einheit: der frühere Vertrag bis 31.08.2025 geht mit (B3), samt Erhöhung 09/2022');
  ok(!e6.fruehere,
    'MV4 Vertrag, der vor dem Übergang endete (Ende = Tag vor dem heutigen Vertrag, 31.12.2014), geht nicht mit');
  const fS = [];
  pv.einheiten.forEach((e) => { [e.miete].concat(e.fruehere || []).filter(Boolean).forEach((m) => {
    const r = Object.assign({}, m); delete r.aenderungen;
    fS.push(...pruefeSchema(r, rumpfSchema('POST', '/projects/{project}/rental-units'), 'rental'));
    (m.aenderungen || []).forEach((a) => { fS.push(...pruefeSchema(a, rumpfSchema('POST', '/projects/{project}/rental-units/{rentalUnit}/rent-changes'), 'rent-change'));
      Object.keys(a).forEach((k) => { if (viviClient.MIETAENDERUNG_FELDER.indexOf(k) < 0) fS.push('Feld ' + k + ' nicht freigegeben'); }); });
  }); });
  ok(!fS.length, 'MV5 frühere Verträge und Mietänderungen passen zum Schema und nur freigegebene Felder' + (fS.length ? ': ' + fS.slice(0, 3).join(' | ') : ''));
  const kaputt = JSON.parse(JSON.stringify(dV)); kaputt._mfh.einheiten[0].ist = '600';
  const pk = mapping.nachVivi(kaputt, { platzhalterNamen: true });
  ok(pk.einheiten[0].miete.rent === 600 && !pk.einheiten[0].miete.aenderungen && pk.hinweise.some((h) => /passen die Mieterhöhungen nicht/.test(h)),
    'MV6 Gegenprobe: Kette geht nicht auf (letzte Erhöhung 560 €, Miete 600 €), dann heutige Miete ab Mietbeginn mit Hinweis, kein erfundener Verlauf');
  /* Ende zu Ende gegen die Attrappe, dann der Mietverlauf in ViVi je Jahr gegen DealPilot */
  const AV = attrappe(); const oidV = '00000000-0000-4000-8000-00000000v210'.replace('v210', '0210');
  const SV = speicherImArbeitsspeicher({ [oidV]: { user: USER, data: dV, nr: 'V' } });
  setzeDeps({ speicher: SV, creds: { getSecret: async () => TOKEN }, client: (t, o) => viviClient.erzeugen(t, Object.assign({}, o, { fetch: AV.holen, maxWarten: 0 })), jetzt: () => SV.zeit.jetzt, schlafen: async () => {} });
  let rV = null; try { rV = await dienst.anlegen(USER, oidV, { platzhalter_namen: true }); } catch (e) { rV = e; }
  const R = Object.values(AV.st.miete);
  ok(rV && rV.ok && !AV.st.fehler.length && R.length === 5 && R.filter((r) => r.rental_type === 'past').length === 2 && rV.angelegt.mietaenderungen === 4,
    'MV7 Anlegen: 5 Mietverhältnisse (2 frühere), 4 Mietänderungen, keine Abweichung von der Spezifikation' + (rV && rV.message ? ': ' + rV.message : '') + (AV.st.fehler.length ? ': ' + AV.st.fehler.join(' | ') : ''));
  const reihe = AV.st.anfragen.filter((a) => /^POST .*rental-units/.test(a));
  ok(reihe.length && /rental-units$/.test(reihe[0]) && reihe.findIndex((a) => /rent-changes$/.test(a)) > 0, 'MV8 Reihenfolge: erst das Mietverhältnis, dann seine Mietänderungen');
  const verlauf = {}; R.forEach((r) => { verlauf[r.id] = { start_state: { rent: r.rent }, rent_changes: (r._aend || []).map((c) => Object.assign({ status: 'active' }, c)) }; });
  const ij = mapping.istJahreAus(R, verlauf, '2021-02-01', '2026-11-23');
  /* DealPilot: WE1 470/520(04.22)/560(04.24), WE3 480/530(04.22) bis 12.23, ab 04.24 650, WE5 400/440(09.22) bis 08.25, WE6 300 */
  const soll = { 2021: 11 * (470 + 480 + 400 + 300), 2025: 12 * 560 + 12 * 650 + 8 * 440 + 12 * 300 };
  ok(Math.abs(ij['2021'].kalt - soll[2021]) < 0.01 && Math.abs(ij['2025'].kalt - soll[2025]) < 0.01,
    'MV9 Mietverlauf in ViVi = DealPilot: 2021 ' + ij['2021'].kalt + ' € (Soll ' + soll[2021] + '), 2025 ' + ij['2025'].kalt + ' € (Soll ' + soll[2025] + ')');
  let rV2 = null; try { rV2 = await dienst.anlegen(USER, oidV, {}); } catch (e) { rV2 = e; }
  ok(Object.values(AV.st.miete).length === 5 && rV2 && rV2.status === 409, 'MV10 kein zweites Anlegen, keine doppelten Mietänderungen');
  const dpz = mapping.dpMietzeiten(dV);
  const lu = mapping.mietLuecken(dpz['1'], [{ id: 'r1', rental_start: '2024-04-01', rent: 650 }], {}, '2021-02-01', '2026-11-23');
  ok(lu['2021'] === 11 && lu['2022'] === 12 && lu['2023'] === 12 && !lu['2024'] && !lu['2025'],
    'MV11 Abdeckung: kennt ViVi nur den heutigen Vertrag (ab 04/2024), fehlen 2021 bis 2023 die Monate mit Vertrag in DealPilot');
  const lu2 = mapping.mietLuecken(dpz['1'], [{ id: 'a', rental_start: '2012-03-01', rental_end: '2023-12-31', rent: 480 }, { id: 'b', rental_start: '2024-04-01', rent: 650 }], {}, '2021-02-01', '2026-11-23');
  const lu5 = mapping.mietLuecken(dpz['2'], [], {}, '2021-02-01', '2026-11-23');
  ok(!Object.keys(lu2).length && lu5['2025'] === 8 && lu5['2021'] === 11, 'MV12 mit früherem Vertrag lückenlos, leere Einheit ohne Verlauf in ViVi: 2025 fehlen 8 Monate');
  const aus = mapping.ausVivi({ projekt: { id: 'p', units: [] }, einheiten: [{ id: 'u1', identifier: 'WE 3', square_meters: 70 }], mietverhaeltnisse: [{ id: 'r1', unit_id: 'u1', rental_start: '2024-04-01', rent: 650 }], mietverlauf: {} },
    { vivi_ids: { einheiten: { e1: { index: 1, nr: '3', unit_id: 'u1' } } }, mitEinheiten: true, objart: 'MFH', jetzt: Date.parse('2026-11-23T10:00:00Z'), uebergang: '2021-02-01', dpMietzeiten: dpz });
  const sj = aus.info.ist_jahre && aus.info.ist_jahre.summe;
  ok(sj && sj['2022'].abgedeckt === false && sj['2025'].abgedeckt === true && aus.info.ist_jahre.luecken['2022'][0].monate === 12,
    'MV13 Abruf meldet je Jahr abgedeckt ja/nein mit Lücken, das Frontend übernimmt nicht abgedeckte Jahre nicht');
  const ve2 = lies('frontend/js/vivi-felder.js');
  ok(ve2.indexOf('ij.summe[j].abgedeckt === false) { werte[j] = null; return; }') >= 0, 'MV14 vivi-felder.js istJahreUebernehmen: nicht abgedeckte Jahre ohne Ist aus ViVi');
}
dienst._setzeDeps(null);

/* ═══ Z · v4350 ViVi ab Investor: Plan-Merkmal statt Vorschau-Funktion (Marcel 24.11.2026) ═══ */
kopf('Z  v4350 ViVi ab Investor: Plan-Merkmal, Upgrade-Hinweis, Gegenprobe');
{
  const VZ = require(P('backend/src/services/vivi/viviZugang.js'));
  const fall = (role, feat) => VZ.entscheiden(role, feat).frei;
  ok(fall('user', { vivi: true }) && fall('admin', {}) && fall('admin', null), 'Z1 Plan mit vivi frei, Admin immer');
  ok(!fall('user', { vivi: false }) && !fall('user', {}) && !fall('user', null) && !fall(null, { vivi: 'ja' }), 'Z2 Starter/Free (false), fehlender Schlüssel, unbekannter Plan, kein echtes true: gesperrt');
  const mig = lies('backend/migrations/128_vivi_plan.sql');
  const an = (/\{"vivi": true\}'::jsonb\s+WHERE id IN \(([^)]*)\)/.exec(mig) || [])[1] || '', aus = (/\{"vivi": false\}'::jsonb WHERE id IN \(([^)]*)\)/.exec(mig) || [])[1] || '';
  ok(/'investor'/.test(an) && /'pro'/.test(an) && /'partner'/.test(an) && /'free'/.test(aus) && /'starter'/.test(aus) && !/'starter'|'free'/.test(an), 'Z3 Migration 128: Investor, Pro, Partner true, Free und Starter false');
  const cfg = lies('frontend/js/config.js');
  const vw = (cfg.match(/^ {8}vivi: +(true|false),/mg) || []).map((z) => /true/.test(z));
  ok(JSON.stringify(vw) === JSON.stringify([false, false, true, true]), 'Z4 config.js spiegelt das Merkmal: free, starter false, investor, pro true');
  const FE = ['vivi', 'vivi-import', 'vivi-mieterhoehung', 'vivi-nk-anpassung', 'vivi-reiter', 'vivi-copilot', 'vivi-steuer-abgleich', 'jahresabgleich', 'unterlagen-eingang'];
  const alt = FE.filter((n) => /DpVorschau[.\w]*\(\s*'vivi'/.test(lies('frontend/js/' + n + '.js').replace(/\/\*[\s\S]*?\*\//g, '')));
  const ohne = FE.filter((n) => !/DpViviZugang/.test(lies('frontend/js/' + n + '.js')));
  ok(!alt.length && !ohne.length, 'Z5 neun Oberflächen fragen DpViviZugang, keine mehr DpVorschau vivi' + (alt.length ? ', alt: ' + alt.join(', ') : '') + (ohne.length ? ', ohne: ' + ohne.join(', ') : ''));
  const B = ['backend/src/routes/ai.js', 'backend/src/services/agentWerkzeuge.js', 'backend/src/services/vivi/viviAuskunft.js'];
  const bAlt = B.filter((d) => /darf\([^)]*\}, 'vivi'\)/.test(lies(d)));
  const bNeu = B.filter((d) => /viviZugang/.test(lies(d)));
  ok(!bAlt.length && bNeu.length === 3, 'Z6 Co-Pilot, Agent-Werkzeug und Auskunft fragen viviZugang.darf' + (bAlt.length ? ', alt: ' + bAlt.join(', ') : ''));
  const zg = lies('frontend/js/vivi-zugang.js'), vj = lies('frontend/js/vivi.js');
  ok(/Enthalten ab dem Paket Investor/.test(zg) && /openPricingModal/.test(zg) && /DpViviZugang\.upgradeHtml\(\)/.test(vj) && !/[–—;]/.test(((/Verbinde DealPilot[^<]*/.exec(zg) || [''])[0])), 'Z7 Starter sieht in den Einstellungen den Hinweis „ab Investor“ mit Knopf zu den Paketen, ohne – und ;');
  ok(/sub && !sub\._fallback/.test(zg), 'Z8 nur eine echte Plan-Antwort wird gemerkt (Rückfall-Plan sperrt nicht bis zum Neuladen)');
  const ix = lies('frontend/index.html');
  ok(ix.indexOf('js/vivi-zugang.js') > ix.indexOf('js/subscription.js') && ix.indexOf('js/vivi-zugang.js') < ix.indexOf('js/vivi.js?'), 'Z9 vivi-zugang.js lädt nach subscription.js und vor vivi.js');
  /* Gegenprobe: eine Entscheidung ohne Plan-Prüfung muss Z2 rot machen */
  const kaputt = new Function('module', lies('backend/src/services/vivi/viviZugang.js').replace("if (planFeatures && planFeatures[MERKMAL] === true)", 'if (true)').replace(/require\([^)]*\)/g, '({})') + '; return module.exports;')({ exports: {} });
  ok(kaputt.entscheiden('user', {}).frei === true, 'Z10 Gegenprobe: ohne Plan-Prüfung wäre Starter frei (Z2 hätte rot gemeldet)');
}
/* ═══ AB · v4400 ViVi-Knöpfe in Deal-Aktion und Einstellungen, Fenster im DealPilot-Design (Marcel 24.11.2026) ═══ */
kopf('AB v4400 Anlegen/Verknüpfen nicht im Reiter Objekt, Fenster, Objektart deutsch');
{
  const vj = lies('frontend/js/vivi.js'), bh = lies('frontend/js/buchhaltung-verbinden.js');
  const ohneKomm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
  /* AB1: die Leiste im Reiter Objekt bietet weder Anlegen noch Verknüpfen */
  const leisteFn = (/function leiste\(\) \{[\s\S]*?\n  \}\n/.exec(vj) || [''])[0];
  ok(leisteFn && !/data-vivi="anlegen"|data-vivi="zuordnen"/.test(leisteFn), 'AB1 Reiter Objekt: Leiste ohne „In ViVi anlegen“ und „Mit ViVi-Objekt verknüpfen“');
  /* AB2: Deal-Aktion hat beide Knöpfe, ViVi meldet verknuepfen und loesen an */
  ok(/data-buha="/.test(bh) && /data-buha-verkn="/.test(bh) && /verknuepfen: zuordnen/.test(vj) && /loesen: loesen/.test(vj), 'AB2 Deal-Aktion: Anlegen und Verknüpfen, Anbieter meldet beides an');
  /* AB3: Einstellungen listen die Objekte mit Anlegen und Verknüpfen je Objekt */
  ok(/function objektListe\(\)/.test(vj) && /data-vivi-obj="anlegen"/.test(vj) && /data-vivi-obj="zuordnen"/.test(vj) && /anlegen\(id\)/.test(vj) && /zuordnen\(id\)/.test(vj), 'AB3 Einstellungen › ViVi: Objektliste mit Anlegen und Verknüpfen je Objekt');
  /* AB4: kein Schließen per Klick daneben in den ViVi-Fenstern */
  const FE = ['vivi', 'vivi-mieterhoehung', 'vivi-nk-anpassung', 'vivi-reiter', 'vivi-import', 'vivi-steuer-abgleich'];
  const neben = FE.filter((n) => /ev\.target === ov|e\.target === ov|target === ov\b/.test(ohneKomm(lies('frontend/js/' + n + '.js'))));
  ok(!neben.length, 'AB4 kein ViVi-Fenster schließt per Klick daneben' + (neben.length ? ': ' + neben.join(', ') : ''));
  /* AB5: Fenster im Rahmen wie „Belege einlesen“ (.oabi-ov, Kopf, Fuß mit .oabi-btn), × über modal-boarding-skin */
  ok(/ov\.className = 'oabi-ov'/.test(vj) && /class="oabi-head"><h3>/.test(vj) && /class="oabi-foot"/.test(vj) && /oabi-btn' \+ \(haupt \? ' primary'/.test(vj)
    && /in vivi anlegen/.test(lies('frontend/js/modal-boarding-skin.js')), 'AB5 Anlegen und Verknüpfen im Boarding-Rahmen (Whitelabel-Token über modal-boarding-skin)');
  /* AB6: keine Rohdaten (JSON) im Fenster */
  ok(!/JSON\.stringify\(v\.nutzlast/.test(vj) && !/Was genau an ViVi geht/.test(ohneKomm(vj)), 'AB6 kein Block „Was genau an ViVi geht“ mit Rohdaten');
  /* AB7: Objektart in der Vorschau deutsch, an ViVi weiter der Typ */
  const art = (d) => { const r = mapping.nachVivi(d, {}); return { zeile: (r.vorschau.filter((z) => z.feld === 'Objektart')[0] || {}).wert, typ: r.projekt.type }; };
  const mfh = art(Object.assign({}, FAELLE[0].d, { objart: 'MFH', objektart: 'MFH' }));
  const etw = art(Object.assign({}, FAELLE[0].d, { objart: 'ETW', objektart: 'ETW' }));
  const alle = ['MFH', 'ETW', 'EFH', 'GESCH', 'GRST', 'GAR', 'XYZ'].map((a) => art(Object.assign({}, FAELLE[0].d, { objart: a, objektart: a })).zeile);
  ok(!alle.some((w) => /[a-z]_[a-z]|house|apartment|commercial|land\b|other/i.test(String(w))) && alle.every(Boolean), 'AB7 Objektart in der Vorschau immer deutsch: ' + alle.join(', '));
  ok(/Mehrfamilienhaus|Eigentumswohnung/.test(String(mfh.zeile) + String(etw.zeile)) && /_house|apartment/.test(mfh.typ + etw.typ), 'AB8 an ViVi geht weiter der ViVi-Typ (' + mfh.typ + ', ' + etw.typ + ')');
  /* AB9 Gegenprobe: der alte Leisten-Knopf würde AB1 rot machen */
  const alt = leisteFn.replace('leisteWeg();', "var knoepfe = '<button data-vivi=\"anlegen\">In ViVi anlegen</button>';");   /* v4510 · leiste() raeumt nur noch ab */
  ok(/data-vivi="anlegen"/.test(alt), 'AB9 Gegenprobe: mit dem alten Knopf in der Leiste wäre AB1 rot');
}
/* ═══ AC · v4510 ViVi raus aus dem Reiter Objekt, Stand und Aktionen in Cockpit und Deal-Aktion, Fragen im Co-Piloten (Marcel 24.11.2026) ═══ */
kopf('AC v4510 keine ViVi-Leiste im Reiter Objekt, Aktionen im Cockpit und in Deal-Aktion, Fragen an ViVi im Co-Piloten');
{
  const ohneKomm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
  const vjc = ohneKomm(lies('frontend/js/vivi.js')), bhc = ohneKomm(lies('frontend/js/buchhaltung-verbinden.js'));
  const vrc = ohneKomm(lies('frontend/js/vivi-reiter.js')), cpc = ohneKomm(lies('frontend/js/copilot-pillen.js'));
  const fnVon = (s) => (/function leiste\(\) \{[\s\S]*?\n  \}\n/.exec(s) || [''])[0];
  const baut = (s) => /id = 'vivi-leiste'/.test(s) || /data-vivi="/.test(fnVon(s));
  ok(fnVon(vjc) && !baut(vjc) && /\$\('vivi-leiste'\); if \(l\) l\.remove\(\)/.test(vjc), 'AC1 Reiter Objekt: keine ViVi-Leiste mehr, eine alte wird abgeräumt');
  const akFn = (/function aktionen\(knopfKlasse\) \{[\s\S]*?\n  \}\n/.exec(vjc) || [''])[0];
  ok(['abgleichen', 'alle-selbst', 'alle-vivi', 'loesen'].every((k) => akFn.indexOf('data-vivi="' + k + '"') >= 0) && vjc.indexOf("closest('[data-vivi-akt] [data-vivi]')") >= 0 && /aktionen: aktionen/.test(vjc),
    'AC2 aktionen(): Jetzt abgleichen, Alle selbst festlegen, Alle aus ViVi, Verknüpfung lösen, Klickgriff über data-vivi-akt');
  ok(vrc.indexOf("DpVivi.aktionen('btn-clean vr-k')") >= 0 && vrc.indexOf('data-vivi-akt="1"') >= 0 && vrc.indexOf('DpViviCopilot.html') < 0, 'AC3 Cockpit › ViVi: Zeile mit Stand und Aktionen, keine Beispielfragen mehr im Reiter');
  ok(bhc.indexOf('a.aktionen(key)') >= 0 && vjc.indexOf("aktionen: function () { var a = aktionen(); return a ? '<span data-vivi-akt=\"1\"") >= 0, 'AC4 Deal-Aktion: Knöpfe aus aktionen() des Anbieters');
  ok(vrc.indexOf("DpObjektCockpit.oeffnen('vivi')") >= 0, 'AC5 „Abgleich mit ViVi“ öffnet bei gewonnenen Objekten das Objekt-Cockpit');
  ok(cpc.indexOf("og.label = 'Fragen an ViVi'") >= 0 && cpc.indexOf('if (!an) { if (alt) alt.remove(); return; }') >= 0 && cpc.indexOf('DpVivi.stand()') >= 0, 'AC6 Co-Pilot: Bereich „Fragen an ViVi“ nur mit ViVi-Stand (Zugang und verknüpft)');
  /* AC7: jede Frage löst beim Server das ViVi-Wissen aus, an der echten frageErkennen */
  let fragen = [];
  { const m = /function viviFragen\(\) \{([\s\S]*?)\n  \}/.exec(cpc); if (m) { try { fragen = new Function(m[1])() || []; } catch (e) { fragen = []; } } }
  const VA = require(path.resolve('backend/src/services/vivi/viviAuskunft.js'));
  const nicht = fragen.filter((f) => !VA.frageErkennen(f));
  ok(fragen.length >= 4 && !nicht.length, 'AC7 jede der ' + fragen.length + ' Fragen an ViVi holt beim Server das ViVi-Wissen' + (nicht.length ? ': nicht erkannt ' + nicht.join(' | ') : ''));
  ok(fragen.length && !fragen.some((f) => /[–—;]/.test(f)), 'AC8 Fragen ohne Gedankenstrich und Semikolon');
  ok(VA.frageErkennen('Wie ist das Wetter morgen?') === null, 'AC9 Gegenprobe: eine Frage ohne ViVi-Bezug holt nichts');
  ok(baut(vjc.replace('function leiste() {', "function leiste() { x = '<button data-vivi=\"abgleichen\">'; ")), 'AC10 Gegenprobe: ein Knopf in leiste() wäre AC1 rot');
}

/* ═══ T3 · v5350t3 KfW in Darlehen II und Staffelstufen nach ViVi (Marcel 30.11.2026, T3 am Musterpark 21) ═══ */
kopf('T3 v5350t3 Darlehen II tilgungsfrei mit Zuschuss als Notiz, künftige Staffelstufen als rent_steps');
{
  const basis = { objart: 'MFH', str: 'Musterpark', hnr: '21', plz: '33602', ort: 'Bielefeld', kp: '845000', kaufdat: '2024-03-01',
    d1: '620000', d1z: '3,65', d1t: '2', d1_bindj: '10', d1_auszahl: '03.2024',
    d2: '65000', d2z: '2,05', d2t: '4,6', d2_bindj: '10', d2_auszahl: '06.2024', d2_type: 'kfw', d2_inst: 'KfW über Beispielbank eG',
    d2_tf_mon: '36', d2_tz_pct: '5', d2_vertrag: 'KfW-261-0000-4711',
    _mfh: { einheiten: [
      { nr: '1', lage: 'EG', wfl: '74', ist: '790', status: 'vermietet', mv_beginn: '2021-05-01', mv_art: 'staffel', mv_erhoehung_art: 'betrag', mv_erhoehung_wert: '20', mv_rhythmus_jahre: '1', mv_naechste_anpassung: '2026-05-01', mv_stufen_offen: '3' },
      { nr: '2', lage: 'OG', wfl: '68', ist: '640', status: 'vermietet', mv_beginn: '2020-07-01', mv_art: 'staffel', mv_erhoehung_art: 'prozent', mv_erhoehung_wert: '2', mv_rhythmus_jahre: '2', mv_naechste_anpassung: '2027-07-01', mv_stufen_offen: '2' },
      { nr: '3', lage: 'DG', wfl: '60', ist: '600', status: 'vermietet', mv_beginn: '2020-07-01', mv_art: 'staffel' } ] } };
  const pl = mapping.nachVivi(basis, { jetzt: Date.parse('2026-11-30T12:00:00Z') });
  const d2 = (pl.darlehen.find((x) => x.schluessel === 'd2') || {}).body || {};
  ok(d2.repayment_free_months === 36, 'T3-1 Darlehen II: 36 tilgungsfreie Monate gehen mit (bisher nur Darlehen I)');
  ok(/KfW-Darlehen KfW-261-0000-4711/.test(d2.notes || '') && /Tilgungszuschuss 5 % \(3\.250,00 €\)/.test(d2.notes || ''), 'T3-2 Darlehen II: KfW, Vertrag und Tilgungszuschuss 5 % (3.250,00 €, v5370f6 zwei Nachkommastellen) als Notiz: ' + d2.notes);
  ok(!/[–—;]/.test(d2.notes || ''), 'T3-3 Notiz ohne Gedankenstrich und Semikolon');
  ok(/, Tilgungszuschuss 5 %$/.test(d2.name || '') && /^Darlehen II KfW über Beispielbank eG/.test(d2.name || '') && d2.name.length <= 255,
    'T5-9 Tilgungszuschuss auch in der Bezeichnung (notes liefert ViVi nie zurück, gemessen an prj_12hgE10gwYhY): ' + d2.name);
  const langB = mapping.nachVivi(Object.assign({}, basis, { d2_inst: 'X'.repeat(300) }), { jetzt: Date.parse('2026-11-30T12:00:00Z') });
  const d2l = (langB.darlehen.find((x) => x.schluessel === 'd2') || {}).body || {};
  ok(d2l.name.length === 255 && /, Tilgungszuschuss 5 %$/.test(d2l.name), 'T5-10 lange Bankbezeichnung: Name bleibt bei 255 Zeichen, der Zuschuss steht trotzdem am Ende');
  const d1 = (pl.darlehen.find((x) => x.schluessel === 'd1') || {}).body || {};
  ok(!d1.notes && !d1.repayment_free_months, 'T3-4 Gegenprobe: Darlehen I ohne KfW und ohne tilgungsfreie Monate bekommt keine Notiz');
  const ein = (i) => ((pl.einheiten[i] || {}).miete) || {};
  const s1 = ein(0).rent_steps || [];
  ok(s1.length === 2 && s1[0].effective_date === '2027-05-01' && s1[0].rent === 810 && s1[1].effective_date === '2028-05-01' && s1[1].rent === 830,
    'T3-5 Staffel um Betrag: Stufe 05/2026 liegt zurück und geht nicht mit, 05/2027 810 €, 05/2028 830 € ' + JSON.stringify(s1));
  ok(pl.hinweise.some((h) => /01\.05\.2026/.test(h) && /Vergangenheit/.test(h)), 'T3-6 Hinweis zur vergangenen Stufe 01.05.2026');
  const s2 = ein(1).rent_steps || [];
  ok(s2.length === 2 && s2[0].rent === 652.8 && s2[1].effective_date === '2029-07-01' && s2[1].rent === 665.86, 'T3-7 Staffel um Prozent: 2 % alle 2 Jahre ab 07/2027 ' + JSON.stringify(s2));
  ok(!ein(2).rent_steps && pl.hinweise.some((h) => /fehlen Angaben zur Staffel/.test(h)), 'T3-8 Staffel ohne Angaben: keine Stufen, Hinweis');
  ok(ein(0).contract_type === 'stepped_rent', 'T3-9 Vertragsart Staffel bleibt stepped_rent');
  const ohne = mapping.nachVivi(Object.assign({}, basis, { d2_tf_mon: '', d2_tz_pct: '', d2_type: 'annuitaet' }), { jetzt: Date.parse('2026-11-30T12:00:00Z') });
  const d2o = (ohne.darlehen.find((x) => x.schluessel === 'd2') || {}).body || {};
  ok(!d2o.notes && d2o.repayment_free_months == null && !/Tilgungszuschuss/.test(d2o.name || ''), 'T3-10 Gegenprobe: Darlehen II ohne KfW-Angaben bleibt wie bisher, auch die Bezeichnung');
  const gepl = mapping.nachVivi(Object.assign({}, basis, { _mfh: { einheiten: [{ nr: '6', lage: '2. OG', wfl: '74', ist: '655', status: 'vermietet', mv_beginn: '2017-11-01',
    erhoehungen: [{ datum: '2027-02-01', art: '558', von: 655, auf: 679 }] }] } }), { jetzt: Date.parse('2026-11-30T12:00:00Z') });
  const m6 = (gepl.einheiten[0] || {}).miete || {};
  ok(m6.rent === 655 && !(m6.aenderungen || []).length && !gepl.hinweise.some((h) => /passen die Mieterhöhungen nicht/.test(h)),
    'T3-11 geplante Erhöhung 01.02.2027: heutige Miete 655 €, kein „passen nicht“, die Planung bleibt bei Mieterhöhung in ViVi');
}
{
  /* T3-12/13: 422 „Einheit nicht anlegen“ → Einheit über /units, Mietverhältnis mit unit_id, genau einmal; andere 422 unverändert */
  const DI = require(P('backend/src/services/vivi/viviDienst.js'));
  const lauf = async (fehlerText) => {
    const rufe = [];
    const cl = { post: async (pfad, body) => {
      rufe.push(pfad + (body.unit_id ? ' mit unit_id' : ''));
      if (/rental-units$/.test(pfad) && !body.unit_id) { const e = new Error('422'); e.code = 'ungueltig'; e.details = fehlerText; throw e; }
      if (/units$/.test(pfad) && !/rental/.test(pfad)) return { data: { id: 'unt_neu' } };
      return { data: { id: 'rtu_neu', unit_id: body.unit_id } };
    } };
    const g = {}, gz = {};
    try { const r = await DI._mietverhaeltnisAnlegen(cl, '/projects/prj_x', { rent: 635 }, { identifier: 'WE 2 · EG rechts', unit_type: 'residential' }, {}, g, gz); return { rufe, r, g, gz }; }
    catch (e) { return { rufe, fehler: e.code, g, gz }; }
  };
  const a = await lauf('Konnte neue Einheit nicht anlegen, bevor das Mietverhältnis erstellt wurde.');
  ok(a.rufe.join(' | ') === '/projects/prj_x/rental-units | /projects/prj_x/units | /projects/prj_x/rental-units mit unit_id' && a.g.unit_id === 'unt_neu' && a.r.data.id === 'rtu_neu' && a.gz.einheiten === 1,
    'T3-12 ViVi 422 „Einheit nicht anlegen“: Einheit zuerst, dann Mietverhältnis mit unit_id (' + a.rufe.join(' | ') + ')');
  const b = await lauf('Mietbeginn liegt nach Mietende.');
  ok(b.fehler === 'ungueltig' && b.rufe.length === 1, 'T3-13 Gegenprobe: ein anderer 422 bleibt ein Abbruch ohne zweite Anfrage');
  /* T3-14/15: 422 mit Begründung von ViVi, Abo-Limit mit klarem Weg (gemessen 30.11.2026: „Einheiten-Limit erreicht. Bitte Abo upgraden.“) */
  const VC = require(P('backend/src/services/vivi/viviClient.js'));
  const altFetch = globalThis.fetch;
  const mitAntwort = async (msg) => { globalThis.fetch = async () => ({ status: 422, json: async () => ({ message: msg }) });
    try { await VC.erzeugen('test-token-t3', {}).post('/projects', { name: 'x' }); return null; } catch (e) { return e; } finally { globalThis.fetch = altFetch; } };
  const l = await mitAntwort('Einheiten-Limit erreicht. Bitte Abo upgraden.');
  ok(l && l.limit === true && /Einheiten-Limit des ViVi-Abos/.test(l.message) && !/[–—;]/.test(l.message), 'T3-14 Abo-Limit: klare Meldung mit Weg (' + (l && l.message) + ')');
  const n = await mitAntwort('Mietbeginn liegt nach Mietende.');
  ok(n && !n.limit && /abgelehnt \(422\): Mietbeginn liegt nach Mietende\./.test(n.message), 'T3-15 andere Begründung steht im Text (' + (n && n.message) + ')');
  /* T3-16/17: Vorschlag Nebenkosten-Vorauszahlung aus umlagef (Vorauszahlung der Mieter) vor den Kostenfeldern (Parkstr. 9: 6 € statt 31 €) */
  const nkPl = mapping.nachVivi({ objart: 'MFH', str: 'Parkstr.', hnr: '9', plz: '32545', ort: 'Bad Oeynhausen', kp: '500000', kaufdat: '2024-12-01', grundsteuer: '336', hg_ul: '0', umlagef: '143,92',
    _mfh: { einheiten: [{ nr: '1', wfl: '92', ist: '644', status: 'vermietet', mv_beginn: '2022-04-01' }, { nr: '2', wfl: '335', ist: '2000', status: 'vermietet', mv_beginn: '2022-04-01' }] } }, {});
  ok(((nkPl.einheiten[0] || {}).miete || {}).monthly_utility_costs === 31, 'T3-16 NK-Vorschlag aus umlagef 143,92 €/Monat nach Fläche: 31 € (' + (((nkPl.einheiten[0] || {}).miete || {}).monthly_utility_costs) + ')');
  const nkPl2 = mapping.nachVivi({ objart: 'MFH', str: 'Parkstr.', hnr: '9', plz: '32545', ort: 'Bad Oeynhausen', kp: '500000', kaufdat: '2024-12-01', grundsteuer: '336',
    _mfh: { einheiten: [{ nr: '1', wfl: '92', ist: '644', status: 'vermietet', mv_beginn: '2022-04-01' }, { nr: '2', wfl: '335', ist: '2000', status: 'vermietet', mv_beginn: '2022-04-01' }] } }, {});
  ok(((nkPl2.einheiten[0] || {}).miete || {}).monthly_utility_costs === 6, 'T3-17 Gegenprobe ohne umlagef: Kostenfelder wie bisher (6 €)');
}

/* ── VH8 · v5450v8 (30.11.2026): Häuser mit Einheiten (DHH/EFH optional, ZFH fest) gehen wie das MFH an ViVi ── */
{
  const basis = { str: 'Musterstraße', hnr: '2', plz: '12345', ort: 'Musterstadt', kp: '320000', kaufdat: '2024-03-01', baujahr: '1975' };
  const zwei = { einheiten: [{ wfl: '110', ist: '780', lage: 'EG', mv_beginn: '2024-04-01' }, { wfl: '65', ist: '480', lage: 'DG', mv_beginn: '2024-04-01' }] };
  ['DHH', 'EFH', 'ZFH'].forEach(function (a) {
    const pl = mapping.nachVivi(Object.assign({}, basis, { objart: a, _mfh: zwei }), { musterAnschrift: true });
    ok(pl.ok && pl.einheiten.length === 2, 'VH8-' + a + ' mit 2 erfassten Einheiten: 2 Einheiten an ViVi (' + pl.einheiten.length + ')');
    ok(pl.einheiten.every(function (e) { return e.miete && e.miete.rent > 0 && e.miete.unit_square_meters > 0; }), 'VH8-' + a + ' je Einheit Miete und Fläche');
    const ohne = mapping.nachVivi(Object.assign({}, basis, { objart: a, wfl: '175', nkm: '1200' }), { musterAnschrift: true });
    ok(ohne.einheiten.length === 1, 'VH8-' + a + ' ohne Einheiten: eine Einheit wie bisher (' + ohne.einheiten.length + ')');
  });
  ok(mapping.nachVivi(Object.assign({}, basis, { objart: 'RH', _mfh: zwei }), { musterAnschrift: true }).einheiten.length === 1, 'VH8-RH Reihenhaus trägt keine Einheiten (wie mfh-einheiten.js)');
  ok(mapping.artMitEinheiten('DHH') && !mapping.ARTEN_MIT_EINHEITEN.DHH, 'VH8 DHH nur optional, nicht fest');
  const paket = { projekt: { id: 'prj_t', type: 'single_family_house', purchase_date: '2024-03-01', purchase_price: 320000 },
    einheiten: [{ id: 'u1', identifier: 'WE 1', unit_type: 'residential', square_meters: 110 }, { id: 'u2', identifier: 'WE 2', unit_type: 'residential', square_meters: 65 }],
    mietverhaeltnisse: [], darlehen: [] };
  const ids = mapping.importIds(paket, 'EFH');
  ok(Object.keys(ids.einheiten).length === 2 && ids.einheiten.e1 && ids.einheiten.e1.index === 1, 'VH8 Import EFH mit 2 Einheiten aus ViVi: beide mit Index');
  const ids1 = mapping.importIds(Object.assign({}, paket, { einheiten: paket.einheiten.slice(0, 1) }), 'EFH');
  ok(ids1.einheiten.e0 && ids1.einheiten.e0.index === null, 'VH8 Gegenprobe Import EFH mit 1 Einheit: Haus ohne Index wie bisher');
}

kopf('DA  v5830 Darlehensart zurück (Testreihe A, Hannover: D II Tilgungsaussetzung blieb „Annuität“)');
{
  const fin = (id, name, f) => Object.assign({ id, name, financing_type: id === 'f1' ? 'primary' : 'parallel', financing_start_date: '2026-04-01',
    financing_amount: 400000, interest_rate: 3.8, is_savings_plan: false, is_repayment_substitute: false, initial_repayment: 2 }, f);
  const aus = (d) => mapping.ausVivi({ projekt: { id: 'p' }, einheiten: [], mietverhaeltnisse: [], darlehen: d }, { vivi_ids: { darlehen: { d1: 'f1', d2: 'f2' } } }).felder;
  const F1 = aus([fin('f1', 'Darlehen I Sparkasse'), fin('f2', 'Darlehen II Bank', { is_repayment_substitute: true, initial_repayment: null })]);
  ok(F1.d2_type && F1.d2_type.wert === 'tilgungsaussetzung' && !F1.d2t, 'DA1 D II Tilgungsersatz -> d2_type tilgungsaussetzung, keine Tilgung zurück (' + JSON.stringify(F1.d2_type) + ')');
  ok(F1.d1_type && F1.d1_type.wert === 'annuitaet' && F1.d1t && F1.d1t.wert === 2, 'DA2 D I ohne Tilgungsersatz -> annuitaet, Tilgung 2 %');
  const F2 = aus([fin('f1', 'Darlehen I Bank', { is_repayment_substitute: true, initial_repayment: null }), fin('f2', 'Darlehen II Sparkasse (KfW)')]);
  ok(F2.d1_type && F2.d1_type.wert === 'tilgungsaussetzung', 'DA3 D I Tilgungsersatz -> tilgungsaussetzung');
  ok(F2.d2_type && F2.d2_type.wert === 'kfw' && F2.d2t && F2.d2t.wert === 2, 'DA4 D II „(KfW)“ in der Bezeichnung -> kfw, Tilgung 2 %');
  const F3 = aus([fin('f1', 'Darlehen I'), fin('f2', 'Darlehen II Volksbank')]);
  ok(!F3.d2_type && F3.d2t && F3.d2t.wert === 2, 'DA5 D II ohne Tilgungsersatz und ohne KfW: Art bleibt stehen (Annuität/KfW in ViVi nicht unterscheidbar), Tilgung zurück');
  ok(!aus([fin('f1', 'Darlehen I'), fin('f2', 'Darlehen II Bankfwx')]).d2_type, 'DA6 „kfw“ nur als eigenes Wort (Bankfwx ist keine KfW)');
  const basisK = { objart: 'ETW', str: 'A', hnr: '1', plz: '33607', ort: 'B', kp: 300000, wirtschaftlicher_uebergang: '2025-04-01', nkm: 950, wfl: 70,
    d1: 200000, d1z: 3.5, d1t: 2, d1_type: 'annuitaet', d2_enabled: true, d2: 50000, d2z: 2.1, d2t: 3, d2_type: 'kfw', d2_inst: 'Sparkasse' };
  const pDK = mapping.nachVivi(basisK, {});
  const d2b = (pDK.darlehen.find((x) => x.schluessel === 'd2') || {}).body || {};
  ok(/\(KfW\)$/.test(d2b.name || ''), 'DA7 Hinweg: KfW-Darlehen trägt „(KfW)“ in der Bezeichnung (' + d2b.name + ')');
  const d2bK = (mapping.nachVivi(Object.assign({}, basisK, { d2_inst: 'KfW' }), {}).darlehen.find((x) => x.schluessel === 'd2') || {}).body || {};
  ok(!/\(KfW\)/.test(d2bK.name || '') && /KfW/.test(d2bK.name || ''), 'DA8 Bank heißt schon KfW: kein doppeltes „(KfW)“ (' + d2bK.name + ')');
  const rund2 = aus([fin('f1', 'Darlehen I'), Object.assign(fin('f2', d2b.name), { is_repayment_substitute: !!d2b.is_repayment_substitute })]);
  ok(rund2.d2_type && rund2.d2_type.wert === 'kfw', 'DA9 Rundweg KfW: hin mit „(KfW)“, zurück als kfw');
  ok(!mapping.nachVivi(basisK, {}).darlehen.some((x) => x.schluessel === 'd1' && /KfW/.test(x.body.name)), 'DA10 Gegenprobe: Darlehen I (Annuität) bekommt kein „(KfW)“');
}

kopf('MF  v6330 Mehrfachauswahl in Einstellungen › ViVi: derselbe Anlegen-Weg, nacheinander, gestellte ViVi-Antwort');
await (async () => {
  const fe = lies('frontend/js/vivi.js');
  const aufrufe = [];
  let antwort = () => Promise.resolve({ ok: true });
  const ctx = frontendModul('frontend/js/vivi.js', { globals: { Auth: { apiCall: (pfad, o) => { aufrufe.push({ pfad, o }); return antwort(pfad, o); } } } });
  const V = ctx.DpVivi;
  ok(V && typeof V.mehrfachLauf === 'function' && typeof V.anlegenSenden === 'function' && typeof V.mehrfach === 'function', 'MF0 DpVivi.mehrfach, mehrfachLauf und anlegenSenden vorhanden');
  /* derselbe Weg: es gibt genau EINE Stelle, die /anlegen ruft, und die Einzelanlage nimmt sie */
  const ohneK = fe.replace(/\/\*[\s\S]*?\*\//g, '');
  ok((ohneK.match(/\/anlegen'/g) || []).length === 1 && /function anlegenSenden[\s\S]{0,260}\/anlegen'/.test(ohneK), 'MF1 genau eine Stelle ruft POST /vivi/objekt/:id/anlegen (anlegenSenden)');
  ok(/anlegenSenden\(key, opt\(\)\)/.test(ohneK) && /anl \? anlegenSenden\(id, o\)/.test(ohneK), 'MF2 Einzelanlage und Mehrfachlauf rufen beide anlegenSenden (keine zweite Logik)');
  ok((ohneK.match(/\/abrufen'/g) || []).length === 1 && /abgleichenSenden\(key\)\.then/.test(ohneK), 'MF3 Abgleich: eine Stelle /abrufen, Einzelabgleich nimmt abgleichenSenden');
  aufrufe.length = 0;
  await V.anlegenSenden('obj-1', { faellig_tag: 5, account_id: 'a1' });
  const a0 = aufrufe[0] || {};
  ok(a0.pfad === '/vivi/objekt/obj-1/anlegen' && a0.o.method === 'POST' && a0.o.body.bestaetigt === true && a0.o.body.faellig_tag === 5 && a0.o.timeout === 240000, 'MF4 anlegenSenden: POST /vivi/objekt/obj-1/anlegen mit bestaetigt true, Optionen, 240 s');

  /* Lauf mit gestellter Antwort: zaehlt gleichzeitige Schritte, Uhr ersetzt */
  async function lauf(ids, gestellt, extra) {
    let gleichzeitig = 0, maxGleich = 0; const reihe = [], meldungen = [], pausen = [];
    const schritt = (id) => { gleichzeitig++; maxGleich = Math.max(maxGleich, gleichzeitig); reihe.push(id);
      return new Promise((res, rej) => { Promise.resolve().then(() => { gleichzeitig--; const g = gestellt(id); if (g) rej(g); else res({ ok: true }); }); }); };
    const erg = await V.mehrfachLauf(ids, schritt, Object.assign({ pause: 2000, warte: (ms) => { pausen.push(ms); return Promise.resolve(); }, melde: (id, z, t) => meldungen.push([id, z, t]) }, extra || {}));
    return { erg, reihe, meldungen, pausen, maxGleich };
  }
  const drei = ['o1', 'o2', 'o3'];
  const L1 = await lauf(drei, () => null);
  ok(L1.erg.ok.join() === 'o1,o2,o3' && !L1.erg.fehler.length && !L1.erg.offen.length, 'MF5 Erfolg: drei von drei angelegt');
  ok(L1.reihe.join() === 'o1,o2,o3' && L1.maxGleich === 1, 'MF6 nacheinander in der gewählten Reihenfolge, nie zwei gleichzeitig');
  ok(L1.pausen.length === 2 && L1.pausen.every((p) => p === 2000), 'MF7 Pause zwischen den Objekten (2 × 2.000 ms, keine nach dem letzten)');
  ok(L1.meldungen.filter((m) => m[1] === 'laeuft').length === 3 && L1.meldungen.filter((m) => m[1] === 'ok').length === 3, 'MF8 Fortschritt je Objekt: läuft, dann erledigt');
  const fehl = Object.assign(new Error('ViVi nicht erreichbar'), { status: 502, code: 'vivi_fehler' });
  const L2 = await lauf(drei, (id) => (id === 'o2' ? fehl : null));
  ok(L2.erg.ok.join() === 'o1,o3' && L2.erg.fehler.join() === 'o2' && L2.reihe.join() === 'o1,o2,o3', 'MF9 Fehler bei einem von drei: o2 Fehler, o1 und o3 trotzdem angelegt');
  ok(L2.meldungen.some((m) => m[0] === 'o2' && m[1] === 'fehler' && m[2] === 'Fehler: ViVi nicht erreichbar'), 'MF10 Ergebnis je Zeile nennt den Grund aus der Antwort');
  const fehlt = Object.assign(new Error('Für ViVi fehlen Angaben: Mietbeginn'), { status: 422, code: 'angaben_fehlen' });
  const L2b = await lauf(drei, (id) => (id === 'o1' ? fehlt : null));
  ok(L2b.erg.ok.join() === 'o2,o3' && L2b.erg.fehler.join() === 'o1', 'MF11 fehlende Angaben (422) stoppen die Runde nicht');
  let halt = false;
  const L3 = await lauf(drei, (id) => { if (id === 'o1') halt = true; return null; }, { gestoppt: () => halt });
  ok(L3.erg.ok.join() === 'o1' && L3.erg.offen.join() === 'o2,o3' && L3.erg.angehalten && L3.reihe.join() === 'o1', 'MF12 Abbruch: nach dem laufenden Objekt angehalten, o2 und o3 nicht gestartet (kein Aufruf)');
  ok(L3.meldungen.filter((m) => m[1] === 'offen').every((m) => /nicht gestartet/i.test(m[2])), 'MF13 angehaltene Objekte als „nicht gestartet“ gemeldet');
  for (const [name, f] of [['429', { status: 429 }], ['bremse_lokal', { status: 429, code: 'bremse_lokal' }], ['kein Token 428', { status: 428, code: 'kein_token' }]]) {
    const L4 = await lauf(drei, (id) => (id === 'o1' ? Object.assign(new Error('x'), f) : null));
    ok(L4.reihe.join() === 'o1' && L4.erg.offen.join() === 'o2,o3', 'MF14 ' + name + ' beendet die Runde: o2 und o3 werden nicht gesendet');
  }
  const L5 = await lauf([], () => null);
  ok(!L5.reihe.length && !L5.erg.ok.length, 'MF15 leere Auswahl sendet nichts');
  /* Gegenprobe: ohne Anhalten laufen alle drei */
  const L6 = await lauf(drei, () => null, { gestoppt: () => false });
  ok(L6.erg.ok.length === 3, 'MF16 Gegenprobe: ohne Anhalten werden alle drei gesendet');
  /* Oberfläche: Aktionsleiste, Kästchen, Bestätigung, kein Schließen per Klick daneben, Esc gesperrt im Lauf */
  ok(/vivi-mf-alle[\s\S]{0,80}Alle auswählen/.test(fe) && /vivi-mf-aktion/.test(fe) && /'Ausführen \(' \+ n \+ '\)'/.test(fe), 'MF17 Aktionsleiste: Alle auswählen, Aktion, Ausführen (n)');
  ok(/In ViVi anlegen'/.test(fe) && /Mit ViVi abgleichen'/.test(fe), 'MF18 Aktionen: In ViVi anlegen, Mit ViVi abgleichen');
  ok(/vivi-mf-start/.test(fe) && /function mehrfach\(aktion, ids\)[\s\S]*?fenster\(/.test(fe), 'MF19 vor dem Ausführen eine Bestätigung mit der Liste (eigenes Fenster)');
  ok(!/vivi-ov['"]?\)?\.(onclick|addEventListener\('click')/.test(fe) && /key === 'Escape' && \$\('vivi-ov'\) && !_anlegenLaeuft/.test(fe), 'MF20 kein Schließen per Klick daneben, Esc gesperrt, solange es läuft');
  const neuText = (fe.slice(fe.indexOf('function objektListe()'), fe.indexOf('function probe(')).match(/'[^'\n]*'/g) || []).filter((t) => /[A-Za-zÄÖÜäöü]{3}/.test(t) && !/^'[.#]?[a-z-]+'$/.test(t));
  ok(neuText.every((t) => !/[–;]/.test(t.replace(/&[a-z]+;/g, ''))) && neuText.length > 20, 'MF21 Kundentext der Liste und des Laufs ohne Gedankenstrich und Semikolon (' + neuText.length + ' Texte)');
})();

console.log('\n' + (rot ? 'ROT · ' + rot + ' Befund(e), ' + gruen + ' grün' : 'SAUBER · ' + gruen + ' Prüfpunkte grün'));
process.exit(rot ? 1 : 0);
