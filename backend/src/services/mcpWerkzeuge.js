'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcpWerkzeuge.js — v5860 · DealPilot für Claude: die Werkzeuge
 *
 * EIN Agent, drei Kanäle. Telegram-Bot, Flow-Schnittstelle (/agent/frage) und jetzt Claude nutzen
 * DIESELBEN Werkzeuge aus services/agentWerkzeuge.js - dort stehen Objektsuche, Kennzahlen, Score,
 * Portfolio, Unterlagen, ViVi, Objekt anlegen, Felder ändern, Marktbericht mit Preisansage.
 * Hier steht nur, was der Kanal MCP anders braucht:
 *
 *   · Zustand zwischen zwei Aufrufen (letzte Liste, letztes Objekt, Preisansage) liegt am Zugang
 *     (mcp_zugaenge.zustand), weil jede MCP-Anfrage für sich steht.
 *   · Schreibende Werkzeuge: Claude fragt den Nutzer vor jedem Aufruf (readOnlyHint false). Die
 *     zweistufigen Werkzeuge (objekt_anlegen, felder_aendern) behalten ihre eigene Rückfrage.
 *     Objekt anlegen prüft zusätzlich die Objektgrenze des Plans (wie POST /objects).
 *   · Kostenpflichtige Werkzeuge (Marktbericht, Marktpreisindikation): NUR mit bestaetigt:true UND einer
 *     vorher abgelegten Preisansage (marktbericht_preis / marktpreis_ohne_objekt). Objekt und Stufe kommen
 *     aus der Preisansage, nie aus den Argumenten (dieselbe Regel wie im Bot, v1821). Die Freigaberegeln des
 *     Nutzers (kostenFreigabe, „nie“) gelten.
 *   · Eigene Werkzeuge, wo der Bot keins hat - jeweils auf denselben Kernen:
 *       schnellcheck         Deal-Check aus Eckdaten ohne Speichern (flowBerechnung.ergebnisBauen)
 *       was_waere_wenn       ein gespeichertes Objekt mit geändertem Preis, Miete, Zins … ohne Speichern
 *       steuer_je_jahr       Steuerwerte je Jahr (dieselbe Abfrage wie der Co-Pilot, routes/ai.js)
 *       ablage_liste / ablage_datei_link   Unterlagen-Ablage lesen; Dateien selbst nur in DealPilot (v5900, Datenschutz)
 *       pdf_erstellen        die PDFs der App über den PDF-Dienst (einheitliche Dokumente und Profi-Bericht,
 *                            NIE das alte jsPDF-Design), Rückgabe als Link, 15 Minuten gültig
 *       dealpilot_copilot    Frage an den Co-Piloten der App (Tageslimit und KI-Deckel wie dort)
 *   · Nicht dabei: Löschen jeder Art.
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');
const { query } = require('../db/pool');

let _w = null;
function bot() { return _w || (_w = require('./agentWerkzeuge')); }

/* ── Kurzlebige Downloads (PDF, Ablage) ──────────────────────────────────
   Im Speicher des Backends, 15 Minuten, höchstens 40 Dateien und 150 MB zugleich. Der Link trägt
   32 Zufallsbytes und sonst nichts; nach Ablauf ist er tot (auch nach einem Neustart). Aufgeräumt
   wird bei jedem Zugriff - kein eigener Takt. */
const DOWNLOAD_MS = 15 * 60 * 1000, DOWNLOAD_MAX = 40, DOWNLOAD_BYTES = 150 * 1024 * 1024;
const _downloads = new Map();
function _aufraeumen() {
  const jetzt = Date.now();
  for (const [k, v] of _downloads) if (v.bis < jetzt) _downloads.delete(k);
  let summe = 0; for (const v of _downloads.values()) summe += v.puffer.length;
  while (_downloads.size > DOWNLOAD_MAX || summe > DOWNLOAD_BYTES) {
    const erster = _downloads.keys().next().value; if (erster == null) break;
    summe -= _downloads.get(erster).puffer.length; _downloads.delete(erster);
  }
}
function downloadAblegen(userId, puffer, dateiname, mime) {
  _aufraeumen();
  const t = crypto.randomBytes(32).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  _downloads.set(t, { userId: userId, puffer: puffer, dateiname: String(dateiname || 'DealPilot.pdf'), mime: mime || 'application/pdf',
    bis: Date.now() + DOWNLOAD_MS });
  _aufraeumen();
  return { token: t, gueltig_bis: new Date(Date.now() + DOWNLOAD_MS).toISOString() };
}
function downloadHolen(token) {
  _aufraeumen();
  const v = _downloads.get(String(token || ''));
  return v && v.bis >= Date.now() ? v : null;
}
/* nur für tools/mcp-pruefen.mjs: Ablauf vorspulen */
function _downloadAltern(token, ms) { const v = _downloads.get(token); if (v) v.bis -= ms; }

/* ── Hilfen ───────────────────────────────────────────────────────────── */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function _objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await query('SELECT id, data, version FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  let d = r.rows[0].data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = {}; } }
  return { id: r.rows[0].id, d: d || {}, version: r.rows[0].version };
}
/* Beträge als deutsche Zeichenkette an die Abbildung: objektRechnung.z() liest den Punkt als Tausender. */
function _de(n) { return String(n).replace('.', ','); }
function _zahl(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Eine Rechnung auf den Kernen, OHNE zu speichern (flowBerechnung.ergebnisBauen). */
async function _rechnen(userId, d, opt) {
  opt = opt || {};
  const flow = require('./flowBerechnung');
  const vorgaben = require('./botVorgabenService');
  const profil = await flow.profilLesen(userId);
  const erg = flow.ergMitProfil(await vorgaben.ergaenzung(userId, d), profil, d);
  if (opt.ekQuote != null) { erg.vom_nutzer.ek_quote = opt.ekQuote; erg.quelle = erg.quelle || {}; erg.quelle.ek_quote = 'Angabe'; }
  const b = flow.ergebnisBauen(d, erg, profil, { markt: opt.markt || null });
  if (!b.ok) return { ok: false, fehlt: b.fehlt, hinweis: b.status === 422 ? 'Ohne ' + b.fehlt.join(' und ') + ' lässt sich nichts rechnen.' : 'Der Rechenkern ist gerade nicht ladbar.' };
  return Object.assign({ ok: true }, b.ergebnis);
}

/* ── Eigene Werkzeuge ─────────────────────────────────────────────────── */
async function schnellcheck(ctx, a) {
  a = a || {};
  const kp = _zahl(a.kaufpreis), nkm = _zahl(a.nettokaltmiete_monat);
  if (!(kp > 0) || !(nkm > 0)) return { ok: false, fehlt: ['kaufpreis', 'nettokaltmiete_monat'].filter((k) => !(_zahl(a[k]) > 0)),
    hinweis: 'Ohne Kaufpreis und Nettokaltmiete im Monat lässt sich nichts rechnen. Frag danach.' };
  const d = { kp: _de(kp), nkm: _de(nkm) };
  const wfl = _zahl(a.wohnflaeche); if (wfl > 0) d.wfl = _de(wfl);
  if (a.plz) d.plz = String(a.plz).replace(/\D/g, '').slice(0, 5);
  if (a.ort) d.ort = String(a.ort).slice(0, 80);
  if (a.objektart) d.objart = String(a.objektart).toUpperCase().slice(0, 8);
  const bj = _zahl(a.baujahr); if (bj > 1700) d.baujahr = String(Math.round(bj));
  const z = _zahl(a.zins), t = _zahl(a.tilgung);
  if (z != null) d.d1z = z; if (t != null) d.d1t = t;
  if (a.lageklasse) d.lageklasse = String(a.lageklasse).toUpperCase().charAt(0);
  /* Bewirtschaftung: ohne Angabe KEIN Score (objektRechnung: „Hausgeld bzw. Bewirtschaftungskosten“) - nichts wird angenommen.
     Entweder Euro im Jahr (nicht umlagefähig) oder Prozent der Jahreskaltmiete wie im Quick-Check der App (bwk_nul_pct). */
  const bwkJ = _zahl(a.bewirtschaftung_nicht_umlagefaehig_jahr), bwkP = _zahl(a.bewirtschaftung_prozent_der_miete);
  if (bwkJ != null && bwkJ >= 0) d.nul_sonst = _de(bwkJ);
  else if (bwkP != null && bwkP >= 0 && bwkP <= 60) { d._bwk_mode = 'percent'; d._bwk_pct_mode = 'nkm'; d.bwk_nul_pct = bwkP; }
  const ek = _zahl(a.eigenkapital_quote);
  const r = await _rechnen(ctx.userId, d, { ekQuote: ek != null && ek >= 0 && ek <= 100 ? ek : null });
  const ohneScore = r.ok && r.quickcheck && r.quickcheck.score == null;
  return Object.assign(r, { gespeichert: false,
    hinweis: 'Schnellcheck aus Eckdaten mit denselben Rechenkernen wie der Quick-Check in DealPilot. Nichts wurde gespeichert. '
      + 'Annahmen stehen in "annahmen" - nenne sie. Score-Stufe wörtlich übernehmen.'
      + (ohneScore ? ' Für den Deal-Score fehlt: ' + ((r.quickcheck.fehlt || []).join(', ') || 'Angaben')
        + '. Frag danach (Zins und Tilgung, nicht umlagefähige Kosten in Euro im Jahr oder in Prozent der Kaltmiete).' : '') });
}

async function was_waere_wenn(ctx, a) {
  a = a || {};
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(o.id);
  let markt = null;
  try {
    const kp0 = require('./objektRechnung').z(o.d.kp);
    if (kp0) {
      const mpi = await bot()._marktpreisIndikation(ctx.userId, o.id, o.d, kp0);
      if (mpi && mpi.vergleich && mpi.vergleich._basis) markt = { basis: mpi.vergleich._basis, grund: mpi.vergleich._abschlag_grund || null };
    }
  } catch (e) { markt = null; }
  const vorher = await _rechnen(ctx.userId, o.d, { markt: markt });
  const d2 = Object.assign({}, o.d);
  const aend = a.aenderungen || {};
  const geaendert = {};
  const setz = (k, fid, dezimal) => { const n = _zahl(aend[k]); if (n == null) return; d2[fid] = dezimal ? n : _de(n); geaendert[k] = n; };
  setz('kaufpreis', 'kp'); setz('nettokaltmiete_monat', 'nkm'); setz('zins', 'd1z', true); setz('tilgung', 'd1t', true);
  setz('eigenkapital', 'ek'); setz('darlehen', 'd1');
  if (!Object.keys(geaendert).length) return { ok: false, hinweis: 'Keine Änderung angegeben (kaufpreis, nettokaltmiete_monat, zins, tilgung, eigenkapital, darlehen).' };
  const nachher = await _rechnen(ctx.userId, d2, { markt: markt });
  return { ok: true, objekt_id: o.id, geaendert: geaendert, vorher: vorher, nachher: nachher, gespeichert: false,
    hinweis: 'Was-wäre-wenn auf den Rechenkernen der App. Am Objekt wurde nichts geändert. Zeige die Unterschiede '
      + '(Cashflow, Rendite, DSCR, Score mit Stufe). Wer es übernehmen will: felder_aendern.' };
}

async function steuer_je_jahr(ctx, a) {
  const o = await _objekt(ctx.userId, (a || {}).id);
  if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(o.id);
  const sj = await require('../routes/ai').copilotSteuerJahre(query, o.id, ctx.userId, o.d);
  return sj ? Object.assign({ ok: true, objekt_id: o.id }, sj)
    : { ok: true, objekt_id: o.id, leer: true, hinweis: 'Für dieses Objekt liegen noch keine Steuerwerte vor (Reiter Steuer in DealPilot).' };
}

async function ablage_liste(ctx, a) {
  a = a || {};
  const ablage = require('./dateiAblage');
  let oid;
  if (a.id) { const o = await _objekt(ctx.userId, a.id); if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden.' }; oid = o.id; ctx.merkeObjekt(o.id); }
  const zeilen = await ablage.liste(ctx.userId, oid);
  return { ok: true, anzahl: zeilen.length, dateien: zeilen.slice(0, 300).map((z) => ({ id: z.id, objekt: z.objekt_name || null,
    objekt_id: z.object_id || null, ordner: z.ordner, name: z.name, jahr: z.jahr || null, groesse_kb: z.groesse ? Math.round(z.groesse / 1024) : null,
    abgelegt: z.created_at })),
    hinweis: zeilen.length > 300 ? 'Nur die ersten 300 Dateien.' : undefined };
}

/* v5900 · Marcel 03.12.2026: „dass die Dokumente erst personenbezogene Daten geschwärzt werden“. Bis v5890 legte dieses
   Werkzeug die Datei als Link ab (GET /mcp/datei/:token, 15 Minuten, ohne Anmeldung). Gemessen: der Link ist ein
   Inhaber-Link ohne Sitzung - wer ihn hat, lädt die Datei, auch Claude selbst mit einem Abruf-Werkzeug. Damit ginge
   ein Mietvertrag oder Kontoauszug ungeschwärzt an Anthropic, und einen PDF- oder Bild-Inhalt kann der Server nicht
   zuverlässig schwärzen. Deshalb liefert das Werkzeug nur noch Name, Ordner, Art, Jahr und Datum; geöffnet wird die
   Datei in DealPilot mit der Sitzung des Nutzers. (pdf_erstellen bleibt: das sind die eigenen Auswertungen des Nutzers.) */
async function ablage_datei_link(ctx, a) {
  const id = String((a || {}).datei_id || '');
  if (!UUID.test(id)) return { ok: false, hinweis: 'datei_id fehlt (aus ablage_liste).' };
  const ablage = require('./dateiAblage');
  const z = (await ablage.liste(ctx.userId)).find((x) => String(x.id) === id);
  if (!z) return { ok: false, gefunden: false, hinweis: 'Datei nicht gefunden.' };
  return { ok: true, name: z.name, ordner: z.ordner, art: z.mime || null, jahr: z.jahr || null, objekt: z.objekt_name || null,
    groesse_kb: z.groesse ? Math.round(z.groesse / 1024) : null, abgelegt: z.created_at, link: null,
    hinweis: 'Aus Datenschutzgründen gibt DealPilot Dateien der Ablage nicht über Claude heraus (sie können personenbezogene '
      + 'Daten enthalten). Sag dem Nutzer, dass er die Datei in DealPilot öffnet: im Fenster zum Einlesen von Unterlagen, Reiter Ablage, '
      + 'Ordner und Name wie oben. Inhalte der Unterlagen liefert objekt_unterlagen (Personendaten als Platzhalter).' };
}

/* PDF: NUR die einheitlichen Dokumente (DpDokumente) und der Profi-Bericht - nie das alte jsPDF-Design,
   auch nicht, wenn das Konto in den Einstellungen „klassisch“ gewählt hat (Marcel 30.11./02.12.2026). */
const PDF_ARTEN = {
  investment: { art: 'dok_investment', objekt: true, name: 'Investment Case' },
  bank: { art: 'dok_bank', objekt: true, name: 'Bankfassung' },
  kurz: { art: 'dok_kurz', objekt: true, name: 'Kurzfassung' },
  kaufpreisaufteilung: { art: 'dok_kaufpreisaufteilung', objekt: true, name: 'Kaufpreisaufteilung' },
  werbungskosten: { art: 'dok_finanzamt', objekt: true, name: 'Werbungskosten' },
  werbungskosten_anlage_v: { art: 'dok_finanzamt_anlagev', objekt: true, name: 'Werbungskosten mit Anlage V' },
  marktbericht: { art: 'marktbericht_profi', objekt: true, bericht: true, name: 'Marktbericht (Profi-Bericht)' },
  trackrecord: { art: 'dok_trackrecord', objekt: false, name: 'Track Record' },
  bankexport: { art: 'dok_bankexport', objekt: false, name: 'Bankexport (alle Darlehen)' }
};
async function pdf_erstellen(ctx, a) {
  a = a || {};
  const A = PDF_ARTEN[String(a.art || '')];
  if (!A) return { ok: false, hinweis: 'Unbekannte Art. Möglich: ' + Object.keys(PDF_ARTEN).join(', ') + '.' };
  const pdf = require('./telegramPdfService');
  if (!pdf.verfuegbar()) return { ok: false, kein_dienst: true, hinweis: 'Der PDF-Dienst ist hier nicht eingerichtet. Weg: DealPilot › Aktionen › Export.' };
  let oid = null, reportId = null;
  if (A.objekt) {
    const o = await _objekt(ctx.userId, a.id);
    if (!o) return { ok: false, gefunden: false, hinweis: 'Für diese Art braucht es die id des Objekts (objekte_liste).' };
    oid = o.id; ctx.merkeObjekt(o.id);
  }
  if (A.bericht) {
    const markt = require('./telegramMarktService');
    const b = await markt.berichte(ctx.userId, oid);
    if (!b.ok) return { ok: false, hinweis: 'Die Berichte ließen sich nicht lesen: ' + b.grund };
    const letzter = b.berichte[b.berichte.length - 1];
    if (!letzter) return { ok: false, kein_bericht: true, hinweis: 'Für dieses Objekt gibt es noch keinen Marktbericht. Biete marktbericht_preis an.' };
    reportId = letzter.report_id;
  }
  const t0 = Date.now();
  try {
    const x = await pdf.erzeugen(ctx.userId, A.art, oid, reportId, {});
    const dl = downloadAblegen(ctx.userId, x.pdf, x.dateiname || ('DealPilot ' + A.name + '.pdf'), 'application/pdf');
    return { ok: true, art: A.name, dateiname: x.dateiname, groesse_kb: Math.round(x.pdf.length / 1024), sekunden: Math.round((Date.now() - t0) / 1000),
      link: ctx.basis + '/mcp/datei/' + dl.token, gueltig_bis: dl.gueltig_bis,
      hinweis: 'Gib dem Nutzer den Link zum PDF. Er gilt 15 Minuten.' };
  } catch (e) {
    return { ok: false, hinweis: pdf.fehlerSatz(e, A.art) };
  }
}

async function dealpilot_copilot(ctx, a) {
  a = a || {};
  try {
    const r = await require('./flowAgent').frage(ctx.userId, { text: a.frage, objekt_id: a.id && UUID.test(a.id) ? a.id : undefined });
    return { ok: true, antwort: r.antwort, schritte: r.schritte, tageslimit: r.tageslimit,
      hinweis: 'Antwort des DealPilot-Co-Piloten. Änderungen, die er vorschlägt, sind NICHT ausgeführt; dafür felder_aendern nehmen.' };
  } catch (e) {
    return { ok: false, hinweis: String((e && e.message) || e).slice(0, 300) };
  }
}

const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const EIGENE = [
  { name: 'schnellcheck', stufe: 'lesen', fn: schnellcheck, titel: 'Schnellcheck aus Eckdaten',
    beschreibung: 'Deal-Check aus Eckdaten OHNE ein Objekt anzulegen und ohne Kosten: Bruttorendite, Faktor, Nebenkosten '
      + '(Grunderwerbsteuer aus der PLZ), Finanzierung, Cashflow, DSCR, Deal-Score mit Stufe und Empfehlung, Zielpreis. '
      + 'Dieselben Rechenkerne wie der Quick-Check der App, das Investmentprofil des Nutzers gilt. Nichts wird gespeichert.',
    parameter: { type: 'object', properties: {
      kaufpreis: { type: 'number', description: 'Kaufpreis in Euro' },
      nettokaltmiete_monat: { type: 'number', description: 'Nettokaltmiete im Monat in Euro (Ist oder erwartet)' },
      wohnflaeche: { type: 'number', description: 'Wohnfläche in m²' },
      plz: { type: 'string' }, ort: { type: 'string' },
      objektart: { type: 'string', description: 'ETW, EFH, ZFH, MFH, DHH, RH, WGH' },
      baujahr: { type: 'integer' },
      zins: { type: 'number', description: 'Sollzins in % p.a. (sonst Vorgabe des Nutzers)' },
      tilgung: { type: 'number', description: 'Anfangstilgung in % p.a.' },
      eigenkapital_quote: { type: 'number', description: 'Eigenkapital in % vom Kaufpreis' },
      bewirtschaftung_nicht_umlagefaehig_jahr: { type: 'number', description: 'nicht umlagefähige Kosten in Euro im Jahr (Verwaltung, Instandhaltung, nicht umlagefähiges Hausgeld). Ohne diese oder die Prozentangabe gibt es keinen Deal-Score.' },
      bewirtschaftung_prozent_der_miete: { type: 'number', description: 'alternativ: nicht umlagefähige Kosten in % der Jahreskaltmiete (wie im Quick-Check der App)' },
      lageklasse: { type: 'string', description: 'A, B oder C' } },
      required: ['kaufpreis', 'nettokaltmiete_monat'], additionalProperties: false } },
  { name: 'was_waere_wenn', stufe: 'lesen', fn: was_waere_wenn, titel: 'Was wäre wenn',
    beschreibung: 'Rechnet ein gespeichertes Objekt mit geänderten Werten durch (Kaufpreis, Miete, Zins, Tilgung, Eigenkapital, '
      + 'Darlehen) und zeigt vorher und nachher: Cashflow, Rendite, DSCR, Score. Am Objekt wird NICHTS geändert.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID, aenderungen: { type: 'object', properties: {
      kaufpreis: { type: 'number' }, nettokaltmiete_monat: { type: 'number' }, zins: { type: 'number' }, tilgung: { type: 'number' },
      eigenkapital: { type: 'number' }, darlehen: { type: 'number' } }, additionalProperties: false } },
      required: ['id', 'aenderungen'], additionalProperties: false } },
  { name: 'steuer_je_jahr', stufe: 'lesen', fn: steuer_je_jahr, titel: 'Steuerwerte je Jahr',
    beschreibung: 'Die Steuerwerte eines Objekts je Jahr (Vorjahr bis nächstes Jahr): Einnahmen, Schuldzinsen, AfA, Bewirtschaftung, '
      + 'Erhaltung, Ergebnis V+V, dazu die aus Belegen oder Bescheinigungen angesetzten Werte und die Belege der Ablage. Keine Steuerberatung.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false } },
  { name: 'ablage_liste', stufe: 'lesen', fn: ablage_liste, titel: 'Unterlagen-Ablage',
    beschreibung: 'Die Dateien der Unterlagen-Ablage (Ordner, Name, Steuerjahr, Größe), für ein Objekt (id) oder alle. Geöffnet werden Dateien in DealPilot (ablage_datei_link sagt wo).',
    parameter: { type: 'object', properties: { id: OBJEKT_ID }, additionalProperties: false } },
  { name: 'ablage_datei_link', stufe: 'lesen', fn: ablage_datei_link, titel: 'Datei aus der Ablage',
    beschreibung: 'Angaben zu einer Datei der Ablage (Name, Ordner, Art, Jahr) und wo der Nutzer sie in DealPilot öffnet. Die Datei selbst gibt DealPilot aus Datenschutzgründen nicht an Claude heraus.',
    parameter: { type: 'object', properties: { datei_id: { type: 'string', description: 'id aus ablage_liste' } },
      required: ['datei_id'], additionalProperties: false } },
  { name: 'pdf_erstellen', stufe: 'lesen', fn: pdf_erstellen, titel: 'PDF erstellen',
    beschreibung: 'Erstellt ein PDF aus DealPilot, dasselbe wie der Export der App, und gibt einen Download-Link (15 Minuten). '
      + 'Arten: investment (Investment Case), bank (Bankfassung), kurz (Kurzfassung), kaufpreisaufteilung, werbungskosten, '
      + 'werbungskosten_anlage_v, marktbericht (letzter Marktbericht des Objekts als Profi-Bericht), trackrecord und bankexport '
      + '(ohne Objekt). Dauert 10 bis 60 Sekunden. Kostet kein Kontingent.',
    parameter: { type: 'object', properties: { art: { type: 'string', enum: Object.keys(PDF_ARTEN) }, id: OBJEKT_ID },
      required: ['art'], additionalProperties: false } },
  { name: 'dealpilot_copilot', stufe: 'lesen', fn: dealpilot_copilot, titel: 'DealPilot-Co-Pilot fragen',
    beschreibung: 'Stellt eine Frage an den Co-Piloten in DealPilot (eigene KI der App mit Objektwissen). Nur, wenn der Nutzer '
      + 'ausdrücklich den DealPilot-Co-Piloten fragen will; sonst die anderen Werkzeuge selbst nutzen. Zählt auf das Co-Pilot-Tageslimit.',
    parameter: { type: 'object', properties: { frage: { type: 'string' }, id: OBJEKT_ID }, required: ['frage'], additionalProperties: false } }
];

/* Bot-Werkzeuge, die hier ein eigenes ersetzen oder nicht passen */
const AUSGELASSEN = { pdf_erstellen: 'eigenes pdf_erstellen (nur neues Design, Link statt Telegram-Datei)' };
/* Schreibende Werkzeuge, die vorhandene Werte überschreiben */
const UEBERSCHREIBT = { felder_aendern: true, vorgaben_setzen: true };

function _schema(w) {
  const p = JSON.parse(JSON.stringify(w.parameter || { type: 'object', properties: {} }));
  p.type = 'object'; p.properties = p.properties || {};
  if ((w.stufe === 'kostet' || w.stufe === 'schreiben') && !p.properties.bestaetigt) {
    p.properties.bestaetigt = { type: 'boolean', description: w.stufe === 'kostet'
      ? 'true NUR nach dem ausdrücklichen Ja des Nutzers zur genannten Preisansage'
      : 'true, wenn der Nutzer die Rückfrage des Werkzeugs bestätigt hat' };
  }
  return p;
}

function _titel(name) { return name.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()); }

/** Liste für tools/list */
function liste() {
  const out = [];
  bot().WERKZEUGE.forEach((w) => {
    if (AUSGELASSEN[w.name]) return;
    const nurLesen = w.stufe === 'lesen';
    let text = w.beschreibung;
    if (w.stufe === 'kostet') text += ' — In Claude: nur mit bestaetigt:true nach dem Ja des Nutzers zur Preisansage.';
    out.push({ name: w.name, title: _titel(w.name), description: text, inputSchema: _schema(w),
      annotations: { title: _titel(w.name), readOnlyHint: nurLesen, destructiveHint: !nurLesen && !!UEBERSCHREIBT[w.name],
        idempotentHint: nurLesen, openWorldHint: w.stufe === 'kostet' } });
  });
  EIGENE.forEach((w) => out.push({ name: w.name, title: w.titel, description: w.beschreibung, inputSchema: _schema(w),
    annotations: { title: w.titel, readOnlyHint: true, destructiveHint: false, idempotentHint: w.name !== 'pdf_erstellen', openWorldHint: false } }));
  return out;
}

function finde(name) {
  const eigen = EIGENE.find((w) => w.name === name);
  if (eigen) return eigen;
  if (AUSGELASSEN[name]) return null;
  return bot().finde(name) || null;
}

/* ── Zustand zwischen zwei Aufrufen ───────────────────────────────────── */
const ANGEBOT_MS = 30 * 60 * 1000;
function ctxAus(z, basis) {
  const s = (z && z.zustand) || {};
  const ctx = {
    userId: z.user_id, kanal: 'mcp', basis: basis, protokoll: [],
    letzteListe: Array.isArray(s.letzteListe) ? s.letzteListe : null,
    letztesObjekt: s.letztesObjekt || null,
    nummerErfunden: !(Array.isArray(s.letzteListe) && s.letzteListe.length),
    entwurf: null, angebotObjekt: null, angebotStufe: null, angebotFrei: null,
    _angebot: (s.angebot && Date.now() - (s.angebot.zeit || 0) < ANGEBOT_MS) ? s.angebot : null,
    merkeObjekt: function (id) { this.letztesObjekt = id; },
    merkeListe: function (ids) { this.letzteListe = ids; this.nummerErfunden = false; },
    anlageFertig: async function () {},
    merkeAngebot: async function (id, adr, stufe, frei) {
      this._angebot = { objekt: id || null, adresse: adr || null, stufe: stufe || null, frei: frei || null, zeit: Date.now() };
    },
    angebotVerbraucht: async function () { this._angebot = null; this.angebotObjekt = null; this.angebotStufe = null; this.angebotFrei = null; }
  };
  return ctx;
}
function zustandAus(ctx) {
  return { letzteListe: Array.isArray(ctx.letzteListe) ? ctx.letzteListe.slice(0, 200) : null, letztesObjekt: ctx.letztesObjekt || null,
    angebot: ctx._angebot || null };
}

/** Objektgrenze des Plans - dieselbe Regel wie requireUnderLimit('objects') an POST /objects. */
async function _objektGrenze(userId) {
  const plan = await require('./subscriptionService').getEffectivePlan(userId);
  const limit = plan.max_objects;
  if (limit == null || limit < 0) return null;
  const r = await query('SELECT COUNT(*) AS cnt FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL', [userId]);
  const n = parseInt(r.rows[0].cnt, 10);
  return n >= limit ? { erreicht: true, anzahl: n, grenze: limit, plan: plan.plan_id } : null;
}

/**
 * aufrufen(zugang, name, args, basis) -> { ergebnis, fehler: bool }
 * zugang: Zeile aus mcpZugang.pruefen (user_id, zugang_id, zustand)
 */
async function aufrufen(zugang, name, args, basis) {
  const w = finde(name);
  if (!w) return { fehler: true, ergebnis: { fehler: 'Unbekanntes Werkzeug: ' + name } };
  const a = Object.assign({}, args || {});
  const ctx = ctxAus(zugang, basis);
  let ergebnis;
  if (w.stufe === 'kostet') {
    if (a.bestaetigt !== true) {
      return { fehler: false, ergebnis: { ok: false, nicht_ausgefuehrt: true,
        hinweis: 'Dieser Abruf kostet Kontingent und wurde NICHT ausgeführt. Rufe zuerst marktbericht_preis (bzw. '
          + 'marktpreis_ohne_objekt) auf, nenne dem Nutzer Stufe, Inhalt und Kosten, und rufe erst nach seinem '
          + 'ausdrücklichen Ja dieses Werkzeug mit bestaetigt:true auf.' } };
    }
    if (!ctx._angebot) {
      return { fehler: false, ergebnis: { ok: false, nicht_ausgefuehrt: true,
        hinweis: 'Es liegt keine Preisansage vor (oder sie ist älter als 30 Minuten). Erst marktbericht_preis mit Stufe bzw. '
          + 'marktpreis_ohne_objekt aufrufen und den Nutzer fragen. Nichts abgerufen, nichts verbraucht.' } };
    }
    ctx.angebotObjekt = ctx._angebot.objekt || null;
    ctx.angebotStufe = ctx._angebot.stufe || null;
    ctx.angebotFrei = ctx._angebot.frei || null;
    delete a.bestaetigt;
  }
  if (w.name === 'objekt_anlegen') {
    const g = await _objektGrenze(ctx.userId);
    if (g) return { fehler: false, ergebnis: { ok: false, grenze_erreicht: true, anzahl: g.anzahl, grenze: g.grenze,
      hinweis: 'Die Objektgrenze des Pakets ist erreicht (' + g.anzahl + ' von ' + g.grenze + '). Nichts angelegt. Mehr Objekte gibt es mit einem größeren Paket (pakete_und_preise).' } };
  }
  try {
    ergebnis = await w.fn(ctx, a);
  } catch (e) {
    if (e && e.mehrdeutig) {
      ergebnis = { ok: false, rueckfrage: true, kandidaten: e.mehrdeutig, grund: e.grund || undefined,
        hinweis: 'Mehrere Objekte passen. Zeige die nummerierte Liste und frag, welches gemeint ist. Nichts ausgeführt.' };
    } else {
      return { fehler: true, ergebnis: { fehler: String((e && e.message) || e).slice(0, 400) }, ctx: ctx };
    }
  }
  if (ergebnis && typeof ergebnis === 'object') {
    if (ctx.bestaetigung) {
      ergebnis.bestaetigungsfrage = String(ctx.bestaetigung).replace(/\*/g, '');
      ergebnis.hinweis_claude = 'Stelle dem Nutzer diese Frage SELBST (in Claude schickt DealPilot keine Nachricht). '
        + 'Erst nach seinem ausdrücklichen Ja das passende Abruf-Werkzeug mit bestaetigt:true aufrufen.';
    }
    if (ctx.berichtPdfLink && !ergebnis.pdf_link) ergebnis.pdf_link = ctx.berichtPdfLink;
    if (ctx.pdfAuftrag) ergebnis.hinweis_pdf = 'Für ein PDF des Berichts pdf_erstellen mit art "marktbericht" aufrufen.';
  }
  return { fehler: false, ergebnis: ergebnis, ctx: ctx };
}

module.exports = { liste, finde, aufrufen, ctxAus, zustandAus, downloadAblegen, downloadHolen, _downloadAltern, PDF_ARTEN, EIGENE, AUSGELASSEN };
