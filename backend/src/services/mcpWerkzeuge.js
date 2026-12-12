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
  /* v6200 · Marktbericht OHNE Objekt (Marktpreisindikation ohne Objekt): nur mit report_id, nur ein Bericht dieses Kontos */
  const nurBericht = !!(A.bericht && (a.id == null || a.id === '') && a.report_id != null && a.report_id !== '');
  if (A.objekt && !nurBericht) {
    const o = await _objekt(ctx.userId, a.id);
    if (!o) return { ok: false, gefunden: false, hinweis: 'Für diese Art braucht es die id des Objekts (objekte_liste).' };
    oid = o.id; ctx.merkeObjekt(o.id);
  }
  if (A.bericht) {
    const markt = require('./telegramMarktService');
    const b = await markt.berichte(ctx.userId, nurBericht ? '' : oid);
    if (!b.ok) return { ok: false, hinweis: 'Die Berichte ließen sich nicht lesen: ' + b.grund };
    if (nurBericht && !b.berichte.some((y) => String(y.report_id) === String(a.report_id))) {
      return { ok: false, nicht_gefunden: true, hinweis: 'Diesen Marktbericht gibt es in diesem Konto nicht. Die Nummern nennt marktberichte_liste.' };
    }
    /* v5940 · /objects/history liefert aufsteigend (ältester zuerst), [length-1] war also der neueste - aber der neueste
       JEDER Stufe, auch eine Stufe-1-Indikation nach der Wertermittlung. Die Wahl trifft jetzt dieselbe Stelle wie in der
       App (marktbericht-profi.js berichtFuer, v5840): neuester Stufe-3-Bericht, sonst neuester ab Stufe 2. Hier wird nur
       geprüft, ob es überhaupt einen gibt. */
    if (!b.berichte.length) return { ok: false, kein_bericht: true, hinweis: 'Für dieses Objekt gibt es noch keinen Marktbericht. Biete marktbericht_preis an.' };
    reportId = null;
    /* v6050 · ein bestimmter Bericht (Knopf „Als PDF“ im Steckbrief und in marktbericht_anzeigen): nur ein Bericht DIESES Objekts */
    if (a.report_id != null && a.report_id !== '') {
      const x = b.berichte.find((y) => String(y.report_id) === String(a.report_id));
      if (!x) return { ok: false, nicht_gefunden: true, hinweis: 'Diesen Marktbericht gibt es zu diesem Objekt nicht. Die Nummern nennt objekt_steckbrief (marktberichte).' };
      reportId = x.report_id;
    }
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

/* ══ v5930 · BELEGE UND UNTERLAGEN LESEN ══════════════════════════════════
   Marcel 03.12.2026 („ja top dann so umsetzen“): Claude soll Rechnungen mit Posten und Summen sowie Verträge vollständig
   durchgehen können, ohne personenbezogene Daten herauszugeben. KEINE neue Auswertung: hier wird nur gelesen, was DealPilot
   beim Einlesen schon gespeichert hat (gemessen, Dateien/MCP/BERICHT-v5930.md):
     objects.data._dok_eingang   { herkunft (je Steuerjahr und Posten: Quelle, Dokument, Betrag), verlauf (je Einlesen:
                                   Dokumente, Übernommenes, nicht Gelesenes), buchungen (je Rechnungsposten: Jahr, Steuerposten,
                                   Brutto, Datei, Position, Aussteller, Datum, Kategorie), vivi_belege (Abgleich mit ViVi) }
     objects.data._dok_auswertung { stand, dokumente (Art, Bezeichnung, Datei, Datum, Jahr, Fakten, Werte, Protokoll,
                                   Steuer- und Sonderumlage-Vorschläge), auswertung (Risiken, WEG, Grundbuch, Baulasten …) }
     Vertragsdaten am Objekt (mv_*) bzw. je Wohnung (_mfh.einheiten[], mit mv_historie)
     dateien (Ablage): Name, Ordner, Art, Jahr, Größe, Datum
   NICHT gespeichert und deshalb nicht lieferbar: Volltext, Netto und Umsatzsteuer je Posten, Rechnungsnummer (außer im
   ViVi-Abgleich), Kündigungsfrist, Klauseln wie Schönheitsreparaturen. Dateien werden NIE nachträglich an eine KI geschickt.
   Ohne das Häkchen der Verbindung (mcp_zugaenge.dokumente_lesen) weist services/mcpRpc.js beide Werkzeuge ab; jede
   Ausgabe läuft durch services/mcpSchwaerzen.js (DOKUMENT_WERKZEUGE). */
function _jsonFeld(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch (e) { return null; }
}
function _eingang(d) {
  const o = _jsonFeld(d && d._dok_eingang) || {};
  return { herkunft: o.herkunft && typeof o.herkunft === 'object' ? o.herkunft : {}, verlauf: Array.isArray(o.verlauf) ? o.verlauf : [],
    buchungen: Array.isArray(o.buchungen) ? o.buchungen : [], vivi: Array.isArray(o.vivi_belege) ? o.vivi_belege : [] };
}
function _auswertungRoh(d) {
  const o = _jsonFeld(d && d._dok_auswertung) || {};
  return { stand: o.stand || null, dokumente: Array.isArray(o.dokumente) ? o.dokumente : [], auswertung: o.auswertung || null };
}
function _nameNorm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
/* Steuerposten der Anlage V (frontend/js/unterlagen-eingang.js POSTEN) */
const STEUERPOSTEN = { schuldzinsen: 'Schuldzinsen', kontofuehrung: 'Kontoführung', bereitstellung: 'Bereitstellungszinsen',
  notar_grundschuld: 'Notar/Grundschuld (anteilig)', vermittlung: 'Vermittlungsprovision Darlehen', finanz_sonst: 'Finanzierung, Sonstiges',
  nk_umlf: 'Umlagefähige Nebenkosten', nk_n_umlf: 'Nicht umlagefähige Nebenkosten', betr_sonst: 'Sonstige Betriebskosten',
  hausverwaltung: 'Hausverwaltung', steuerber: 'Steuerberatung', porto: 'Porto, Büromaterial', verw_sonst: 'Verwaltung, Sonstiges',
  fahrtkosten: 'Fahrtkosten', verpflegung: 'Verpflegungsmehraufwand', hotel: 'Übernachtungskosten', inserat: 'Inserate / Vermietung',
  gericht: 'Gericht & Rechtsanwalt', telefon: 'Telefon/Internet', sonst_kosten: 'Sonstige Kosten', erhaltungsaufwand: 'Erhaltungsaufwand',
  anschaffungsnah: 'Anschaffungsnahe Herstellkosten', sonst_bewegl_wg: 'Bewegliche Wirtschaftsgüter (AfA)', afa: 'AfA Gebäude' };
function _umlagefaehig(b) {
  if (b.feld === 'nk_umlf' || /^Nebenkosten umlagef/i.test(String(b.kategorie || ''))) return true;
  if (b.feld === 'nk_n_umlf' || /nicht umlagef/i.test(String(b.kategorie || ''))) return false;
  return null;
}
function _cent(x) { return Math.round(Number(x) * 100) / 100; }
function _posten(b) {
  return { position: b.position || null, kategorie: b.kategorie || null, steuerposten: b.feld || null,
    steuerposten_name: STEUERPOSTEN[b.feld] || null, umlagefaehig: _umlagefaehig(b), steuerjahr: Number(b.jahr) || null,
    betrag_brutto_eur: _zahl(b.betrag) != null ? _cent(b.betrag) : null, von_hand_korrigiert: b.hand === true || undefined,
    uebernommen_am: b.am || null };
}
const NICHT_GESPEICHERT = ['Volltext des Dokuments', 'Netto und Umsatzsteuer je Posten (gespeichert ist der Bruttobetrag)',
  'Rechnungsnummer (nur im Abgleich mit ViVi)', 'Kündigungsfrist und Klauseln wie Schönheits- oder Kleinreparaturen'];

/** Alle Dokumente, die DealPilot zu einem Objekt kennt: Ablage, Auswertung, Buchungen, ViVi-Abgleich, Verlauf. */
async function _katalog(userId, o) {
  const ein = _eingang(o.d), aus = _auswertungRoh(o.d);
  let dateien = [];
  try { dateien = await require('./dateiAblage').liste(userId, o.id); } catch (e) { dateien = []; }
  const m = new Map();
  const eintrag = (name) => {
    const k = _nameNorm(name); if (!k) return null;
    if (!m.has(k)) m.set(k, { name: String(name).trim(), datei: null, auswertung: null, buchungen: [], vivi: [], verlauf: [] });
    return m.get(k);
  };
  dateien.filter((f) => f.quelle !== 'objektfoto').forEach((f) => { const e = eintrag(f.name); if (e && !e.datei) e.datei = f; });
  aus.dokumente.forEach((x) => { const e = eintrag(x.datei || x.label || x.typ); if (e) e.auswertung = x; });
  ein.buchungen.forEach((b) => { const e = eintrag(b.datei); if (e) e.buchungen.push(b); });
  ein.vivi.forEach((b) => { const e = eintrag(b.datei); if (e) e.vivi.push(b); });
  ein.verlauf.forEach((v) => (Array.isArray(v.dokumente) ? v.dokumente : []).forEach((x) => {
    if (!x || !x.name || x.typ === 'Auswertung') return;
    const e = eintrag(x.name); if (e) e.verlauf.push({ v: v, typ: x.typ || null });
  }));
  (ein.verlauf || []).forEach((v) => (Array.isArray(v.nicht_gelesen) ? v.nicht_gelesen : []).forEach((nm) => {
    const e = eintrag(nm); if (e) e.verlauf.push({ v: v, nicht_gelesen: true });
  }));
  return { liste: [...m.values()], ein: ein, aus: aus };
}
function _kennung(e) { return e.datei ? String(e.datei.id) : 'name:' + e.name; }
function _art(e) {
  if (e.auswertung) return e.auswertung.label || e.auswertung.typ || 'Dokument';
  if (e.buchungen.length || e.vivi.length) return 'Rechnung / Beleg';
  const m = e.datei && e.datei.meta; if (m && m.art) return m.art;
  const t = e.verlauf.find((x) => x.typ); return t ? t.typ : (e.datei ? 'Datei der Ablage' : 'Dokument');
}

/* Vertragsdaten: am Objekt (ETW, EFH) und je Wohnung (Mehrfamilienhaus) */
const MV_OBJEKT = ['mv_art', 'mv_beginn', 'mv_mieter', 'mv_kaution', 'mv_letzte_erhoehung', 'mv_letzte_erhoehung_betrag', 'mv_naechste_anpassung',
  'mv_befristet_bis', 'mv_kuendigungsverzicht_bis', 'mv_abw_jahre', 'mv_erhoehung_art', 'mv_erhoehung_wert', 'mv_rhythmus_jahre', 'mv_stufen_offen',
  'mv_in_mietentwicklung', 'mv_notiz'];
function _vertraege(d) {
  const nimm = (q, felder) => { const o = {}; felder.forEach((k) => { const v = q[k]; if (v !== undefined && v !== null && v !== '' && v !== false) o[k] = v; }); return o; };
  const aus = [];
  const obj = nimm(d, MV_OBJEKT.concat(['nkm', 'nk_vorauszahlung']));
  if (Object.keys(obj).some((k) => /^mv_/.test(k))) aus.push(Object.assign({ einheit: 'Objekt' }, obj));
  const mfh = _jsonFeld(d._mfh);
  const E = mfh && Array.isArray(mfh.einheiten) ? mfh.einheiten : [];
  E.forEach((e, i) => {
    if (!e) return;
    const v = nimm(e, MV_OBJEKT.concat(['nk_vorauszahlung', 'stellplatz_miete', 'kueche_miete']));
    if (!Object.keys(v).some((k) => /^mv_/.test(k)) && !(Array.isArray(e.mv_historie) && e.mv_historie.length)) return;
    aus.push(Object.assign({ einheit: (e.art === 'gewerbe' ? 'Gewerbe ' : 'Whg. ') + (e.nr || (i + 1)), lage: e.lage || null,
      wohnflaeche_m2: _zahl(e.wfl), kaltmiete_ist_eur: _zahl(e.ist), status: e.status || null }, v,
      { fruehere_vertraege: Array.isArray(e.mv_historie) && e.mv_historie.length ? e.mv_historie.slice(0, 20) : undefined }));
  });
  return aus;
}

async function dokument_lesen(ctx, a) {
  a = a || {};
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(o.id);
  const k = await _katalog(ctx.userId, o);
  const wahl = String(a.dokument || '').trim();
  if (!wahl) {
    return { ok: true, objekt_id: o.id, anzahl: k.liste.length, stand_auswertung: k.aus.stand,
      dokumente: k.liste.slice(0, 300).map((e) => ({ dokument: _kennung(e), name: e.name, art: _art(e),
        jahr: (e.datei && e.datei.meta && e.datei.meta.jahr) || (e.auswertung && e.auswertung.jahr) || (e.buchungen[0] && e.buchungen[0].jahr) || null,
        ordner: e.datei ? e.datei.ordner : null, in_ablage: !!e.datei, posten: e.buchungen.length || undefined,
        ausgewertet: !!e.auswertung || undefined, nicht_lesbar: e.verlauf.some((x) => x.nicht_gelesen) || undefined })),
      hinweis: 'Alle Dokumente, die DealPilot zu diesem Objekt kennt. Für den Inhalt eines Dokuments dokument_lesen mit id und dokument aufrufen. '
        + 'Personenbezogene Angaben stehen als Platzhalter.' };
  }
  const e = k.liste.find((x) => _kennung(x) === wahl || (x.datei && String(x.datei.id) === wahl) || _nameNorm(x.name) === _nameNorm(wahl.replace(/^name:/, '')));
  if (!e) return { ok: false, gefunden: false, hinweis: 'Dieses Dokument kennt DealPilot zu dem Objekt nicht. dokument_lesen nur mit id liefert die Liste.' };
  const aus = { ok: true, objekt_id: o.id,
    dokument: { dokument: _kennung(e), name: e.name, art: _art(e), ordner: e.datei ? e.datei.ordner : null,
      jahr: (e.datei && e.datei.meta && e.datei.meta.jahr) || null, abgelegt: e.datei ? e.datei.created_at : null,
      groesse_kb: e.datei && e.datei.groesse ? Math.round(e.datei.groesse / 1024) : null, in_ablage: !!e.datei } };
  if (e.verlauf.length) {
    aus.eingelesen = e.verlauf.slice(-10).map((x) => ({ am: x.v.am || null, weg: x.v.quelle || null, nicht_lesbar: x.nicht_gelesen || undefined,
      uebernommen: x.nicht_gelesen ? undefined : (Array.isArray(x.v.uebernommen) ? x.v.uebernommen.slice(0, 40) : []) }));
  }
  if (e.auswertung) {
    const x = e.auswertung;
    aus.auswertung = { typ: x.typ || null, bezeichnung: x.label || null, datum: x.datum || null, art: x.art || null, jahr: x.jahr || null,
      fakten: Array.isArray(x.fakten) ? x.fakten : undefined, werte: x.werte || undefined, protokoll: x.protokoll || undefined,
      steuer_vorschlaege: Array.isArray(x.steuer) && x.steuer.length ? x.steuer : undefined,
      sonderumlagen: Array.isArray(x.su) && x.su.length ? x.su : undefined };
    const ow = require('./objektWissen').unterlagen(o.d);
    const marke = [_nameNorm(x.label), _nameNorm(x.typ), _nameNorm(e.name)].filter((s) => s && s.length >= 4);
    if (ow && Array.isArray(ow.risiken)) {
      const r = ow.risiken.filter((ri) => { const q = _nameNorm(ri.quelle); return q && marke.some((mk) => q.indexOf(mk) >= 0 || mk.indexOf(q) >= 0); });
      if (r.length) aus.risiken_aus_diesem_dokument = r;
    }
  }
  if (e.buchungen.length || e.vivi.length) {
    const posten = e.buchungen.map(_posten);
    const sum = (l) => _cent(l.reduce((s, p) => s + (p.betrag_brutto_eur || 0), 0));
    const jeJahr = {}, jeKat = {};
    posten.forEach((p) => {
      const j = String(p.steuerjahr || 'ohne Jahr'); jeJahr[j] = _cent((jeJahr[j] || 0) + (p.betrag_brutto_eur || 0));
      const kk = p.kategorie || 'ohne Kategorie'; jeKat[kk] = _cent((jeKat[kk] || 0) + (p.betrag_brutto_eur || 0));
    });
    const b0 = e.buchungen.find((b) => b.aussteller) || e.vivi.find((b) => b.absender) || {};
    aus.rechnung = { aussteller: b0.aussteller || b0.absender || null,
      rechnungsdatum: (e.buchungen.find((b) => b.datum) || e.vivi.find((b) => b.datum) || {}).datum || null,
      rechnungsnummer: (e.vivi.find((b) => b.rechnungsnr) || {}).rechnungsnr || null,
      posten: posten, anzahl_posten: posten.length, summe_brutto_eur: posten.length ? sum(posten) : null,
      je_steuerjahr: posten.length ? jeJahr : undefined, je_kategorie: posten.length ? jeKat : undefined,
      netto_eur: null, umsatzsteuer_eur: null,
      abgleich_vivi: e.vivi.length ? e.vivi.map((b) => ({ jahr: b.jahr || null, datum: b.datum || null, betrag_eur: _zahl(b.betrag), aussteller: b.absender || null,
        rechnungsnummer: b.rechnungsnr || null, text: b.text || null, posten: Array.isArray(b.posten) && b.posten.length ? b.posten : undefined })) : undefined };
  }
  const istVertrag = /mietvertrag|vertrag/i.test([_art(e), e.name, e.datei && e.datei.ordner, e.auswertung && e.auswertung.typ].join(' '));
  if (istVertrag) {
    aus.vertragsdaten = _vertraege(o.d);
    aus.vertragsdaten_hinweis = 'Die Vertragsdaten speichert DealPilot an der Wohnung bzw. am Objekt, nicht an der Datei. '
      + 'Welche Wohnung zu diesem Vertrag gehört, steht in eingelesen (übernommen) oder ergibt sich aus Lage, Fläche und Mietbeginn.';
  }
  aus.volltext = null;
  aus.nicht_gespeichert = NICHT_GESPEICHERT;
  aus.hinweis = 'Inhalt so, wie DealPilot ihn beim Einlesen gespeichert hat. Den Volltext speichert DealPilot nicht, die Datei öffnet der Nutzer in DealPilot. '
    + 'Beträge sind brutto. Was unter nicht_gespeichert steht, nie schätzen oder ergänzen, sondern sagen, dass es fehlt. '
    + 'Personenbezogene Angaben stehen als Platzhalter. Keine Steuerberatung.';
  return aus;
}

async function belege_liste(ctx, a) {
  a = a || {};
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
  ctx.merkeObjekt(o.id);
  const k = await _katalog(ctx.userId, o);
  const nurJahr = _zahl(a.jahr);
  const jahre = {};
  const J = (j) => (jahre[j] = jahre[j] || { jahr: Number(j) || null, belege: [], je_kategorie: {}, je_steuerposten: {}, gesamtsumme_brutto_eur: 0 });
  k.liste.forEach((e) => {
    const jeJ = {};
    e.buchungen.forEach((b) => { const j = String(Number(b.jahr) || 'ohne Jahr'); (jeJ[j] = jeJ[j] || []).push(b); });
    Object.keys(jeJ).forEach((j) => {
      if (nurJahr && Number(j) !== nurJahr) return;
      const z = J(j), posten = jeJ[j].map(_posten);
      const summe = _cent(posten.reduce((s, p) => s + (p.betrag_brutto_eur || 0), 0));
      z.belege.push({ dokument: _kennung(e), datei: e.name, aussteller: (jeJ[j].find((b) => b.aussteller) || {}).aussteller || null,
        datum: (jeJ[j].find((b) => b.datum) || {}).datum || null, posten: posten, summe_brutto_eur: summe });
      posten.forEach((p) => {
        const kk = p.kategorie || 'ohne Kategorie'; z.je_kategorie[kk] = _cent((z.je_kategorie[kk] || 0) + (p.betrag_brutto_eur || 0));
        const sp = p.steuerposten_name || p.steuerposten || 'ohne Steuerposten'; z.je_steuerposten[sp] = _cent((z.je_steuerposten[sp] || 0) + (p.betrag_brutto_eur || 0));
      });
      z.gesamtsumme_brutto_eur = _cent(z.gesamtsumme_brutto_eur + summe);
    });
  });
  /* Belege im Ordner Belege der Ablage, zu denen keine Posten gespeichert sind */
  const ohne = k.liste.filter((e) => e.datei && /^belege/i.test(String(e.datei.ordner || '')) && !e.buchungen.length && !e.vivi.length)
    .filter((e) => !nurJahr || Number(e.datei.meta && e.datei.meta.jahr) === nurJahr)
    .map((e) => ({ dokument: _kennung(e), datei: e.name, jahr: (e.datei.meta && e.datei.meta.jahr) || null }));
  const vivi = [];
  k.liste.forEach((e) => e.vivi.forEach((b) => { if (!nurJahr || Number(b.jahr) === nurJahr) vivi.push({ dokument: _kennung(e), datei: e.name, jahr: b.jahr || null,
    datum: b.datum || null, betrag_eur: _zahl(b.betrag), aussteller: b.absender || null, rechnungsnummer: b.rechnungsnr || null }); }));
  const herkunft = [];
  Object.keys(k.ein.herkunft).forEach((yk) => {
    const m = /^y(\d{4})$/.exec(yk); if (!m || (nurJahr && +m[1] !== nurJahr)) return;
    Object.keys(k.ein.herkunft[yk] || {}).forEach((f) => { const h = k.ein.herkunft[yk][f] || {};
      herkunft.push({ jahr: +m[1], steuerposten: STEUERPOSTEN[f] || f, betrag_eur: _zahl(h.betrag), quelle: h.quelle || null, dokument: h.dok || null, am: h.am || null }); });
  });
  const liste = Object.values(jahre).sort((x, y) => (y.jahr || 0) - (x.jahr || 0));
  if (!liste.length && !ohne.length && !vivi.length) {
    return { ok: true, objekt_id: o.id, leer: true, hinweis: 'Zu diesem Objekt' + (nurJahr ? ' und Jahr ' + nurJahr : '') + ' sind keine Belege mit Posten gespeichert. '
      + 'Belege liest man in DealPilot im Reiter Steuern › Belege und Unterlagen ein.' };
  }
  return { ok: true, objekt_id: o.id, jahre: liste, belege_ohne_posten: ohne.length ? ohne : undefined, abgleich_vivi: vivi.length ? vivi : undefined,
    steuerwerte_aus_belegen: herkunft.length ? herkunft : undefined,
    hinweis: 'Je Steuerjahr die eingelesenen Belege mit ihren Posten (Beträge brutto, wie übernommen), Summe je Kategorie, je Steuerposten der Anlage V '
      + 'und Gesamtsumme. belege_ohne_posten liegen in der Ablage, ohne dass Posten gespeichert sind. Netto und Umsatzsteuer speichert DealPilot nicht. '
      + 'Details eines Belegs mit dokument_lesen (dokument). Keine Steuerberatung.' };
}

/* ══ v5930 · STEUER-CHECKLISTE JE JAHR ════════════════════════════════════
   Marcel 03.12.2026: „Ich muss meine Steuer 2026 machen. Was fehlt mir bei meinen Objekten dieses Jahr noch?“ GESUCHT, ob es
   das schon gibt: der Jahresabgleich (frontend/js/jahresabgleich.js stand(), Pilot-Analyse › Jahresabgleich) und der
   Assistent „<Jahr> fertig machen“ (jahresabschluss.js) prüfen Miete, Wert, Haus, Steuer je Jahr, aber nur im Browser am
   geöffneten Objekt. Hier wird DIESELBE Logik an den gespeicherten Daten gelesen, nichts neu gerechnet:
     Miete      _jahre[J].nkm_j (eigen) bzw. nkm_j_vivi, sonst die Steuerrechnung (tax_records, Soll)   = jahresabgleich.js stand().miete
     Steuer     _jahre[J].steuer_status geplant | erklaert | bescheid, _jahre[J].fest                  = steuerStand()
     Haus       Protokoll und Jahresabrechnung bzw. Wirtschaftsplan des Jahres aus _dok_auswertung       = hausStand()
     Belege     _dok_eingang.buchungen (Jahr, Kategorie, Betrag), Herkunft je Steuerposten (_dok_eingang.herkunft)
     angesetzt  _tax_overrides yJ (Zinsbescheinigung, Belege, eigene Angaben), Vorschläge der Unterlagen (_dok_auswertung
                dokumente[].steuer), die der Jahresabschluss im Schritt Steuer anbietet, solange sie in der Anlage V fehlen
     AfA        geb_ant, afa_satz bzw. afa_eigen, kaufdat
     ViVi       viviDienst.werte (nur lesen): Belege führt ViVi, Belege des Jahres in ViVi gegen die gemerkten in DealPilot
   Keine Steuerberatung. */
const _J_FELD = { einnahmen_km: 'Mieteinnahmen (Kaltmiete)', einnahmen_nk: 'Umlagen', schuldzinsen: 'Schuldzinsen', afa: 'Gebäude-AfA',
  erhaltungsaufwand: 'Erhaltungsaufwand', nk_umlf: 'umgelegte Kosten', nk_n_umlf: 'nicht umlagefähige Nebenkosten', betr_sonst: 'sonstige Betriebskosten' };
function _jahrAusText(s) { const m = /((?:19|20)\d\d)/.exec(String(s || '')); return m ? +m[1] : null; }
function _ov(d, j) { const o = _jsonFeld(d._tax_overrides) || {}; const y = o['y' + j]; return y && typeof y === 'object' ? y : {}; }
function _gesetzt(v) { const n = Number(v); return Number.isFinite(n) && n !== 0; }

/** Rein: die Punkte eines Objekts für ein Jahr. Ohne Datenbank prüfbar (tools/mcp-pruefen.mjs). */
function checklistePunkte(d, jahr, opt) {
  opt = opt || {};
  const heute = opt.heuteJahr || new Date().getFullYear();
  const lauf = jahr >= heute;
  const jb = ((_jsonFeld(d._jahre) || {})[String(jahr)]) || {};
  const ov = _ov(d, jahr);
  const ein = _eingang(d), aus = _auswertungRoh(d);
  const her = ein.herkunft['y' + jahr] || {};
  const tr = opt.steuer || null;
  const fest = jb.fest && typeof jb.fest === 'object' ? jb.fest : {};
  const P = [];
  const punkt = (p) => { P.push(p); return p; };
  const quelleOv = (f) => (her[f] ? (her[f].quelle === 'Beleg' ? 'Beleg' : 'Unterlage') + (her[f].dok ? ' (' + her[f].dok + ')' : '') : 'eigene Angabe in der Anlage V');
  const WEG = '„' + jahr + ' fertig machen“ in der Pilot-Analyse, Reiter Jahresabgleich';

  /* 1 · Mieteinnahmen */
  if (_zahl(jb.nkm_j) != null) punkt({ punkt: 'Mieteinnahmen', stand: 'erledigt', quelle: 'Ist-Kaltmiete im Jahresbuch eingetragen', wert_eur: _zahl(jb.nkm_j) });
  else if (_zahl(jb.nkm_j_vivi) != null) punkt({ punkt: 'Mieteinnahmen', stand: 'erledigt', quelle: 'Ist-Kaltmiete aus dem ViVi-Mietverlauf', wert_eur: _zahl(jb.nkm_j_vivi) });
  else if (_gesetzt(ov.einnahmen_km)) punkt({ punkt: 'Mieteinnahmen', stand: 'erledigt', quelle: quelleOv('einnahmen_km'), wert_eur: _zahl(ov.einnahmen_km) });
  else punkt({ punkt: 'Mieteinnahmen', stand: lauf ? 'laufend' : 'fehlt', quelle: tr && _gesetzt(tr.einnahmen_vv) ? 'nur gerechnet (Soll aus der Miete der Wohnungen)' : 'keine',
    wert_eur: tr && _gesetzt(tr.einnahmen_vv) ? _zahl(tr.einnahmen_vv) : undefined,
    naechster_schritt: (lauf ? 'Nach Jahresende ' : '') + 'die tatsächlich erhaltene Kaltmiete eintragen: ' + WEG + ', Schritt Miete.' });

  /* 2 · Umlagen (Nebenkosten-Vorauszahlungen) */
  if (_gesetzt(ov.einnahmen_nk)) punkt({ punkt: 'Umlagen (Nebenkosten-Vorauszahlungen)', stand: 'erledigt', quelle: quelleOv('einnahmen_nk'), wert_eur: _zahl(ov.einnahmen_nk) });
  else if (_gesetzt(_zahl(d.umlagef)) || _gesetzt(_zahl(d.nk_vorauszahlung)) || _gesetzt(_zahl(d.hg_ul)))
    punkt({ punkt: 'Umlagen (Nebenkosten-Vorauszahlungen)', stand: 'teilweise', quelle: 'nur der Sollwert am Objekt',
      naechster_schritt: 'Die im Jahr erhaltenen Vorauszahlungen bzw. Nachzahlungen eintragen: Reiter Steuer, Anlage V, Jahr ' + jahr + ', Zeile Umlagen.' });
  else punkt({ punkt: 'Umlagen (Nebenkosten-Vorauszahlungen)', stand: 'nicht_noetig', quelle: 'am Objekt werden keine Kosten umgelegt' });

  /* 3 · Schuldzinsen */
  const darlehen = ['d1', 'd2', 'd3'].some((k) => _gesetzt(_zahl(d[k])));
  if (_gesetzt(ov.schuldzinsen)) punkt({ punkt: 'Schuldzinsen', stand: 'erledigt', quelle: her.schuldzinsen ? 'Zinsbescheinigung bzw. ' + quelleOv('schuldzinsen') : 'eigene Angabe in der Anlage V', wert_eur: _zahl(ov.schuldzinsen) });
  else if (!darlehen) punkt({ punkt: 'Schuldzinsen', stand: 'nicht_noetig', quelle: 'kein Darlehen am Objekt' });
  else punkt({ punkt: 'Schuldzinsen', stand: lauf ? 'laufend' : 'teilweise', quelle: tr && _gesetzt(tr.schuldzinsen) ? 'nur aus dem Tilgungsplan gerechnet' : 'keine',
    wert_eur: tr && _gesetzt(tr.schuldzinsen) ? _zahl(tr.schuldzinsen) : undefined,
    naechster_schritt: 'Zinsbescheinigung der Bank für ' + jahr + ' einlesen: Reiter Steuern › Belege und Unterlagen.' });

  /* 4 · AfA-Grundlage */
  const geb = _zahl(d.geb_ant), satz = _zahl(d.afa_satz), eigen = _gesetzt(_zahl(d.afa_eigen)), kd = d.kaufdat || null;
  const afaFehlt = [];
  if (!(geb > 0 && geb <= 100) && !eigen) afaFehlt.push('Gebäudeanteil (Kaufpreisaufteilung)');
  if (!(satz > 0) && !eigen) afaFehlt.push('AfA-Satz');
  if (!kd) afaFehlt.push('Kaufdatum');
  punkt(afaFehlt.length
    ? { punkt: 'AfA-Grundlage', stand: 'fehlt', quelle: 'fehlt: ' + afaFehlt.join(', '),
      naechster_schritt: 'Reiter Steuer: Kaufpreisaufteilung (BMF-Arbeitshilfe) mit Gebäudeanteil und AfA-Satz, im Reiter Objekt das Kaufdatum.' }
    : { punkt: 'AfA-Grundlage', stand: 'erledigt', quelle: eigen ? 'eigene AfA-Bemessung' : 'Gebäudeanteil ' + String(geb).replace('.', ',') + ' %, AfA-Satz ' + String(satz).replace('.', ',') + ' %, Kaufdatum ' + kd,
      wert_eur: tr && _gesetzt(tr.afa) ? _zahl(tr.afa) : undefined });

  /* 5 · Belege des Jahres je Kategorie */
  const bj = ein.buchungen.filter((b) => Number(b.jahr) === jahr);
  const jeKat = {}; let summe = 0; const dateien = {};
  bj.forEach((b) => { const k = b.kategorie || 'ohne Kategorie', v = _zahl(b.betrag) || 0; jeKat[k] = _cent((jeKat[k] || 0) + v); summe = _cent(summe + v); dateien[_nameNorm(b.datei)] = 1; });
  const viviJ = ein.vivi.filter((b) => Number(b.jahr) === jahr);
  if (bj.length) punkt({ punkt: 'Erhaltungsaufwand und Belege', stand: 'erledigt', quelle: Object.keys(dateien).length + ' Belege mit ' + bj.length + ' Posten eingelesen',
    belege_anzahl: Object.keys(dateien).length, posten_anzahl: bj.length,   /* v6210 · Belege-Zahl für jahresabschluss */
    je_kategorie_eur: jeKat, summe_eur: summe, erhaltungsaufwand_angesetzt_eur: _gesetzt(ov.erhaltungsaufwand) ? _zahl(ov.erhaltungsaufwand) : undefined });
  else if (viviJ.length) punkt({ punkt: 'Erhaltungsaufwand und Belege', stand: 'erledigt', quelle: viviJ.length + ' Belege zum Abgleich mit ViVi gemerkt (ViVi führt die Belege)', belege_anzahl: viviJ.length,
    summe_eur: _cent(viviJ.reduce((s, b) => s + (_zahl(b.betrag) || 0), 0)) });
  else punkt({ punkt: 'Erhaltungsaufwand und Belege', stand: lauf ? 'laufend' : 'fehlt', quelle: 'für ' + jahr + ' ist kein Beleg eingelesen', belege_anzahl: 0,
    naechster_schritt: 'Rechnungen des Jahres (Reparaturen, Verwaltung, Kontoführung …) einlesen: Reiter Steuern › Belege und Unterlagen. Gab es keine, ist der Punkt erledigt.' });

  /* 6 · Hausgeld- bzw. Nebenkostenabrechnung des Jahres */
  const doks = aus.dokumente.filter((x) => x && !x.entfernt);
  const djahr = (x) => (typeof x.jahr === 'number' ? x.jahr : _jahrAusText(x.datum));
  const abr = doks.find((x) => x.typ === 'hausgeld' && /abrechnung/i.test(String(x.art || '')) && djahr(x) === jahr);
  const wp = doks.find((x) => x.typ === 'hausgeld' && /wirtschaftsplan/i.test(String(x.art || '')) && djahr(x) === jahr);
  const istWeg = String(d.objart || '').toUpperCase() === 'ETW' || doks.some((x) => x.typ === 'hausgeld' || x.typ === 'weg_protokoll');
  if (istWeg) {
    if (abr || fest.haus) punkt({ punkt: 'Hausgeldabrechnung', stand: 'erledigt', quelle: abr ? 'Jahresabrechnung ' + jahr + ' eingelesen (' + (abr.datei || abr.label || 'Dokument') + ')' : 'Schritt Haus festgeschrieben' });
    else punkt({ punkt: 'Hausgeldabrechnung', stand: wp ? 'teilweise' : (lauf ? 'laufend' : 'fehlt'), quelle: wp ? 'nur der Wirtschaftsplan ' + jahr : 'keine Abrechnung für ' + jahr,
      naechster_schritt: 'Jahresabrechnung ' + jahr + ' der Verwaltung einlesen (kommt meist im Folgejahr): Reiter Haus & Unterlagen, Belege, Unterlagen und Rechnungen einlesen.' });
  } else {
    const nkDa = _gesetzt(ov.nk_umlf) || _gesetzt(ov.nk_n_umlf) || bj.some((b) => /nebenkosten/i.test(String(b.kategorie || '')));
    punkt(nkDa ? { punkt: 'Nebenkosten des Hauses', stand: 'erledigt', quelle: _gesetzt(ov.nk_umlf) || _gesetzt(ov.nk_n_umlf) ? quelleOv(_gesetzt(ov.nk_umlf) ? 'nk_umlf' : 'nk_n_umlf') : 'Belege der Kategorie Nebenkosten' }
      : { punkt: 'Nebenkosten des Hauses', stand: lauf ? 'laufend' : 'fehlt', quelle: 'keine Nebenkosten für ' + jahr + ' erfasst',
        naechster_schritt: 'Rechnungen für Wasser, Müll, Strom, Heizung usw. einlesen: Reiter Steuern › Belege und Unterlagen.' });
  }

  /* 7 · Grundsteuer und Versicherung */
  const kat = (re) => bj.some((b) => re.test(String(b.kategorie || '')));
  const gstBescheid = doks.find((x) => x.typ === 'grundsteuerbescheid' && (djahr(x) == null || djahr(x) <= jahr));
  if (kat(/grundsteuer/i)) punkt({ punkt: 'Grundsteuer', stand: 'erledigt', quelle: 'Beleg ' + jahr + ' eingelesen' });
  else if (gstBescheid) punkt({ punkt: 'Grundsteuer', stand: 'erledigt', quelle: 'Grundsteuerbescheid eingelesen' + (djahr(gstBescheid) ? ' (' + djahr(gstBescheid) + ')' : '') });
  else if (istWeg && abr) punkt({ punkt: 'Grundsteuer', stand: 'teilweise', quelle: 'nicht im Hausgeld enthalten, Bescheid fehlt',
    naechster_schritt: 'Grundsteuerbescheid einlesen: Reiter Steuern › Belege und Unterlagen.' });
  else punkt({ punkt: 'Grundsteuer', stand: lauf ? 'laufend' : 'fehlt', quelle: _gesetzt(_zahl(d.grundsteuer)) ? 'nur der Planwert am Objekt' : 'keine',
    naechster_schritt: 'Grundsteuerbescheid oder Zahlung ' + jahr + ' einlesen: Reiter Steuern › Belege und Unterlagen.' });
  if (kat(/versicherung/i)) punkt({ punkt: 'Versicherung', stand: 'erledigt', quelle: 'Beleg ' + jahr + ' eingelesen' });
  else if (istWeg && abr) punkt({ punkt: 'Versicherung', stand: 'erledigt', quelle: 'Gebäudeversicherung steckt in der Hausgeldabrechnung' });
  else punkt({ punkt: 'Versicherung', stand: lauf ? 'laufend' : 'fehlt', quelle: 'keine Rechnung ' + jahr,
    naechster_schritt: 'Rechnung der Gebäude- bzw. Haftpflichtversicherung einlesen: Reiter Steuern › Belege und Unterlagen.' });

  /* 8 · Vorschläge aus Unterlagen, die in der Anlage V noch fehlen (Jahresabschluss, Schritt Steuer) */
  const offen = [];
  doks.forEach((x) => (Array.isArray(x.steuer) ? x.steuer : []).forEach((s) => {
    if (s && Number(s.jahr) === jahr && s.feld && !_gesetzt(ov[s.feld])) offen.push({ steuerposten: s.wort || _J_FELD[s.feld] || STEUERPOSTEN[s.feld] || s.feld, betrag_eur: _zahl(s.betrag), aus: x.label || x.typ || 'Unterlage' });
  }));
  if (offen.length) punkt({ punkt: 'Werte aus Unterlagen noch nicht übernommen', stand: 'fehlt', quelle: offen.length + ' Vorschläge', vorschlaege: offen,
    naechster_schritt: WEG + ', Schritt Steuer: die Vorschläge prüfen und übernehmen.' });

  /* 9 · Steuerstand des Jahres */
  const st = jb.steuer_status || 'geplant';
  punkt({ punkt: 'Steuerstand ' + jahr, stand: st === 'bescheid' ? 'erledigt' : (st === 'erklaert' ? 'teilweise' : 'offen'),
    quelle: st === 'bescheid' ? 'Bescheid liegt vor' : (st === 'erklaert' ? 'erklärt, Bescheid steht aus' : 'noch nicht erklärt'),
    festgeschrieben: fest.steuer ? true : undefined,
    naechster_schritt: st === 'bescheid' ? undefined : 'Nach Abgabe bzw. Bescheid den Stand setzen: ' + WEG + ', Schritt Steuer (geplant, erklärt, Bescheid).' });

  /* 10 · ViVi führt die Belege: Stand des Abgleichs */
  if (opt.vivi && opt.vivi.verknuepft && opt.vivi.belege_fuehrung) {
    const sj = opt.vivi.steuer && (opt.vivi.steuer[jahr] || opt.vivi.steuer[String(jahr)]);
    const inVivi = sj && sj.belege_liste && Array.isArray(sj.belege_liste.liste) ? sj.belege_liste.liste.length
      : (sj && Array.isArray(sj.belege_liste) ? sj.belege_liste.length : null);
    punkt({ punkt: 'Abgleich mit ViVi', stand: viviJ.length || inVivi ? 'teilweise' : 'offen',
      quelle: 'Belege führt ViVi. In DealPilot gemerkt: ' + viviJ.length + (inVivi != null ? ', in ViVi gelesen: ' + inVivi : ', aus ViVi noch nicht gelesen') + (opt.vivi.steuer_stand ? ' (Stand ' + String(opt.vivi.steuer_stand).slice(0, 10) + ')' : ''),
      naechster_schritt: 'Den Abgleich (fehlt in ViVi, fehlt in DealPilot, gleich) im Reiter ViVi bzw. Steuern › Belege je Jahr durchgehen.' });
  }

  const fehlt = P.filter((p) => p.stand === 'fehlt').length, teil = P.filter((p) => ['teilweise', 'offen', 'laufend'].indexOf(p.stand) >= 0).length;
  return { punkte: P, fehlt: fehlt, teilweise: teil, erledigt: P.filter((p) => p.stand === 'erledigt' || p.stand === 'nicht_noetig').length,
    ampel: fehlt ? 'rot' : (teil ? 'gelb' : 'gruen') };
}

async function steuer_checkliste(ctx, a) {
  a = a || {};
  const heute = new Date().getFullYear();
  const jahr = Math.round(_zahl(a.jahr) || heute);
  if (jahr < 2000 || jahr > heute + 1) return { ok: false, hinweis: 'Jahr zwischen 2000 und ' + (heute + 1) + ' angeben.' };
  let objekte;
  if (a.id) {
    const o = await _objekt(ctx.userId, a.id);
    if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste.' };
    ctx.merkeObjekt(o.id); objekte = [o];
  } else {
    const r = await query('SELECT id, data, version FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no NULLS LAST, created_at', [ctx.userId]);
    objekte = r.rows.map((z) => { let d = z.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = {}; } } return { id: z.id, d: d || {} }; });
  }
  /* Bestand: gewonnen, nicht verloren, im Jahr schon gekauft (Kaufdatum bis Jahresende) */
  const bestand = objekte.filter((o) => (o.d._deal_won === true || o.d._deal_won === 'true') && !(o.d._deal_lost === true || o.d._deal_lost === 'true')
    && !(_jahrAusText(o.d.kaufdat) > jahr));
  if (!bestand.length) {
    return { ok: true, jahr: jahr, anzahl: 0, hinweis: a.id ? 'Dieses Objekt ist ' + jahr + ' nicht im Bestand (nicht gewonnen oder später gekauft).'
      : 'Für ' + jahr + ' ist kein Objekt im Bestand (gewonnen und bis Jahresende gekauft). Die Steuer-Checkliste gilt nur für Bestandsobjekte.' };
  }
  let steuer = {};
  try {
    const r = await query('SELECT object_id, einnahmen_vv, schuldzinsen, afa FROM tax_records WHERE user_id = $1 AND year = $2 AND object_id = ANY($3::uuid[])',
      [ctx.userId, jahr, bestand.map((o) => o.id)]);
    r.rows.forEach((z) => { steuer[String(z.object_id)] = z; });
  } catch (e) { steuer = {}; }
  const liste = [];
  for (const o of bestand) {
    let vivi = null;
    try { vivi = await require('./vivi/viviDienst').werte(ctx.userId, o.id); } catch (e) { vivi = null; }
    const c = checklistePunkte(o.d, jahr, { heuteJahr: heute, steuer: steuer[String(o.id)] || null, vivi: vivi });
    liste.push(Object.assign({ id: o.id, adresse: [o.d.str, o.d.hnr].filter(Boolean).join(' ') + (o.d.ort ? ', ' + [o.d.plz, o.d.ort].filter(Boolean).join(' ') : '') }, c));
  }
  const ord = { rot: 0, gelb: 1, gruen: 2 };
  liste.sort((x, y) => ord[x.ampel] - ord[y.ampel] || y.fehlt - x.fehlt);
  return { ok: true, jahr: jahr, laufendes_jahr: jahr >= heute || undefined, anzahl: liste.length,
    ampeln: { rot: liste.filter((x) => x.ampel === 'rot').length, gelb: liste.filter((x) => x.ampel === 'gelb').length, gruen: liste.filter((x) => x.ampel === 'gruen').length },
    objekte: liste.slice(0, 40),
    hinweis: 'Checkliste für die Steuer ' + jahr + ' aus dem, was in DealPilot gespeichert ist (dieselben Schritte wie der Jahresabgleich der App). '
      + 'Je Objekt zuerst die Punkte mit stand fehlt, dann teilweise bzw. offen, je mit naechster_schritt nennen. laufend heißt: das Jahr läuft noch. '
      + 'nicht_noetig nicht als Lücke nennen. Beträge sind die gespeicherten, nichts schätzen. Keine Steuerberatung, für die Erklärung gilt die Beratung durch Steuerberater.' };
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
      + 'werbungskosten_anlage_v, marktbericht (Marktbericht des Objekts als Profi-Bericht, mit report_id ein bestimmter, sonst der neueste der '
      + 'Stufe 3, ohne Objekt nur mit report_id), trackrecord und bankexport (ohne Objekt). Dauert 10 bis 60 Sekunden. Kostet kein Kontingent.',
    parameter: { type: 'object', properties: { art: { type: 'string', enum: Object.keys(PDF_ARTEN) }, id: OBJEKT_ID,
      report_id: { type: ['integer', 'string'], description: 'nur bei art marktbericht: Nummer des Berichts aus objekt_steckbrief (marktberichte)' } },
      required: ['art'], additionalProperties: false } },
  { name: 'dealpilot_copilot', stufe: 'lesen', fn: dealpilot_copilot, titel: 'DealPilot-Co-Pilot fragen',
    beschreibung: 'Stellt eine Frage an den Co-Piloten in DealPilot (eigene KI der App mit Objektwissen) und gibt seine Antwort zurück. '
      + 'NUR, wenn der Nutzer ausdrücklich den DealPilot-Co-Piloten bzw. die Einschätzung der App-KI will („frag den Co-Piloten“). '
      + 'NICHT für Zahlen, Kennzahlen, Score, Steuer, Unterlagen, Hilfe oder Einrichtung: dafür gibt es direkte Werkzeuge '
      + '(objekte_liste, objekt_kennzahlen, schnellcheck, was_waere_wenn, steuer_checkliste, hilfe_suchen, integration_einrichten), '
      + 'sie sind genauer, schneller und kosten kein Tageslimit. Zählt auf das Co-Pilot-Tageslimit.',
    parameter: { type: 'object', properties: { frage: { type: 'string' }, id: OBJEKT_ID }, required: ['frage'], additionalProperties: false } },
  /* v5930 · nur mit dem Häkchen der Verbindung (mcp_zugaenge.dokumente_lesen), sonst weist mcpRpc.js ab */
  { name: 'dokument_lesen', stufe: 'lesen', fn: dokument_lesen, titel: 'Dokument lesen',
    beschreibung: 'Inhalt eines eingelesenen Dokuments, so wie DealPilot ihn gespeichert hat: Art, Datum, Aussteller, bei Rechnungen jeder Posten '
      + 'mit Bruttobetrag, Kategorie, Steuerposten, Steuerjahr und umlagefähig, Summe je Jahr und Kategorie; bei Verträgen die gelesenen '
      + 'Vertragsdaten (Beginn, Art, Befristung, Kündigungsverzicht, Kaution, Staffel, Erhöhungen, frühere Verträge); bei Unterlagen die '
      + 'Auswertung (Fakten, Werte, Protokoll, Risiken). Ohne dokument die Liste aller Dokumente des Objekts. Personenbezogenes als Platzhalter. '
      + 'Braucht die Freigabe „Inhalte meiner Belege und Unterlagen“ der Verbindung.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID,
      dokument: { type: 'string', description: 'dokument aus der Liste (dokument_lesen nur mit id), eine datei_id aus ablage_liste oder der Dateiname' } },
      required: ['id'], additionalProperties: false } },
  { name: 'belege_liste', stufe: 'lesen', fn: belege_liste, titel: 'Belege je Jahr',
    beschreibung: 'Die eingelesenen Belege eines Objekts je Steuerjahr: jeder Beleg mit Posten und Summe, Summe je Kategorie und je Steuerposten der '
      + 'Anlage V, Gesamtsumme; dazu Belege der Ablage ohne gespeicherte Posten und der Abgleich mit ViVi. Beträge brutto. '
      + 'Braucht die Freigabe „Inhalte meiner Belege und Unterlagen“ der Verbindung.',
    parameter: { type: 'object', properties: { id: OBJEKT_ID, jahr: { type: 'integer', description: 'nur dieses Steuerjahr' } },
      required: ['id'], additionalProperties: false } },
  { name: 'steuer_checkliste', stufe: 'lesen', fn: steuer_checkliste, titel: 'Steuer-Checkliste je Jahr',
    beschreibung: 'Was fehlt für die Steuer eines Jahres? Je Bestandsobjekt erledigt bzw. fehlt mit Quelle: Mieteinnahmen, Umlagen, '
      + 'Schuldzinsen (Zinsbescheinigung oder nur Tilgungsplan), AfA-Grundlage, Belege je Kategorie mit Summe, Hausgeld- bzw. '
      + 'Nebenkostenabrechnung, Grundsteuer, Versicherung, noch nicht übernommene Werte aus Unterlagen, Steuerstand (geplant, '
      + 'erklärt, Bescheid), bei ViVi der Stand des Abgleichs. Dazu je Lücke der nächste Schritt in DealPilot und eine Ampel je Objekt. '
      + 'Nutze es bei „ich muss meine Steuer 2026 machen, was fehlt noch?“. Keine Steuerberatung.',
    parameter: { type: 'object', properties: { jahr: { type: 'integer', description: 'Steuerjahr, ohne Angabe das laufende' }, id: OBJEKT_ID },
      additionalProperties: false } },
  ...require('./mcp/mietspiegel').WERKZEUGE   /* v5960 · Mietspiegel und ortsübliche Vergleichsmiete */
];
EIGENE.push.apply(EIGENE, require('./mcp/miettabelle').WERKZEUGE);   /* v6060 · Miettabelle der App: Vergleichsmiete nach Baujahr, Größe, Modernisierung (services/mcp/miettabelle.js) */
EIGENE.push.apply(EIGENE, require('./mcp/integrationen').WERKZEUGE);   /* v5990 · Integrationen einrichten (services/mcp/integrationen.js) */
/* v5930 · Werkzeuge mit INHALTEN von Belegen und Unterlagen: nur mit dem Häkchen der Verbindung */
const INHALT_WERKZEUGE = { dokument_lesen: true, belege_liste: true, objekt_unterlagen: true };
require('./mcp/dokumente').registrieren(EIGENE, INHALT_WERKZEUGE);   /* v5980 · Unterlagen hochladen, auslesen, übernehmen (services/mcp/dokumente.js) */

/* Bot-Werkzeuge, die hier ein eigenes ersetzen oder nicht passen */
const AUSGELASSEN = { pdf_erstellen: 'eigenes pdf_erstellen (nur neues Design, Link statt Telegram-Datei)',
  hilfe_suchen: 'eigenes hilfe_suchen: die ganze Hilfe mit Ansicht (services/mcp/hilfe.js, v6430), das des Bots bleibt für Telegram' };
/* Schreibende Werkzeuge, die vorhandene Werte überschreiben */
const UEBERSCHREIBT = { felder_aendern: true, vorgaben_setzen: true };
require('./mcp/weitere').registrieren(EIGENE, AUSGELASSEN);   /* v6000 · Lücken der Funktionsmatrix, felder_aendern mit Schutz vor Überschreiben (services/mcp/weitere.js) */
require('./mcp/vorschlaege').registrieren(EIGENE);   /* v6070 · felder_fehlend und feld_vorschlag, nur belegte Ableitungen (services/mcp/vorschlaege.js) */
require('./mcp/akquise').registrieren(EIGENE);   /* v6080 · Akquise: Exposé einlesen, ablegen, Quick-Check, anlegen (services/mcp/akquise.js) */
require('./mcp/immometrica').registrieren(EIGENE);   /* v6080 · ImmoMetrica: Suchaufträge, Treffer, Übernahme (services/mcp/immometrica.js) */
require('./mcp/gefuehrt').registrieren(EIGENE);   /* v6080 · geführte Eingabe der App (services/mcp/gefuehrt.js) */
require('./mcp/mieterhoehung').registrieren(EIGENE);   /* v6240 · Mietleiter und Mieterhöhung eintragen, Kern mietpotenzial-kern (services/mcp/mieterhoehung.js) */
require('./mcp/pipeline').registrieren(EIGENE);   /* v6150 · Akquise-Pipeline: Status setzen, verwerfen, Fall anlegen (services/mcp/pipeline.js) */
require('./mcp/bewertung').registrieren(EIGENE);   /* v7220 · wohnung_bewerten: Lage, Kauf- und Mietpreise je m², Vergleichsmiete mit Aufbau und Investor-Ansatz, Stufen 1 bis 3, Ansicht (services/mcp/bewertung.js) */
require('./mcp/grob').registrieren(EIGENE);   /* v7120 · Akquise: Grobeinschätzung mehrerer Anzeigen, vormerken, Gegenprüfung Anzeige gegen Exposé (services/mcp/grob.js) */
require('./mcp/waechter').registrieren(EIGENE);   /* v6150 · ImmoMetrica-Wächter je Suchauftrag (services/mcp/waechter.js) */
require('./mcp/linien').registrieren(EIGENE);
require('./mcp/hilfe').registrieren(EIGENE);   /* v6430 · hilfe_suchen: ganze Hilfe, Glossar, Videos, Atlas, Sprünge, Ansicht (services/mcp/hilfe.js) */
require('./mcp/strategie').registrieren(EIGENE);   /* v6450 · Marktzinsen, Zielbild und Steuer je Objekt mit Ansicht (services/mcp/strategie.js) */
require('./mcp/mietpotenzial').registrieren(EIGENE);
require('./mcp/zielbild').registrieren(EIGENE);   /* v7370 · Soll und Zielbild festlegen (Bestand als Soll, Neuvermietung als Zielbild), mit Rückfrage (services/mcp/zielbild.js) */   /* v6460 · Mietpotenzial je Einheit und im Portfolio mit Ansicht, Übernehmen über mieterhoehung_eintragen (services/mcp/mietpotenzial.js) */
require('./mcp/mieterhoehungSchreiben').registrieren(EIGENE);   /* v6510 · Mieterhöhungsverlangen § 558a BGB als PDF in die Ablage, PDF baut die App (services/mcp/mieterhoehungSchreiben.js) */
require('./mcp/mietsteigerung').registrieren(EIGENE);   /* v7620 · Mietsteigerung p.a. lesen mit Wirkung am Kern, Staffel- und Indexmiete je Objekt bzw. Wohnung erfassen (services/mcp/mietsteigerung.js) */
require('./mcp/ankaufSparring').registrieren(EIGENE);   /* v7620 · Sparring für den Ankauf: Lücken nach gemessener Wirkung, Dokument, Amt, Vorschlag, Sparringsfragen (services/mcp/ankaufSparring.js) */
require('./mcp/objektfragen').registrieren(EIGENE);   /* v6410 · Verkauf und Exit, Termine und Fristen, Versicherungen, Energie je Objekt (services/mcp/objektfragen.js) */
require('./mcp/partner').registrieren(EIGENE);   /* v6520 · Partner-Cockpit: Kunden, Plätze, Stände, Anmerkungen, Übergaben, nur Partner (services/mcp/partner.js) */
require('./mcp/einrichtung').registrieren(EIGENE);   /* v6370 · Start, Einrichtung, Neues Objekt, Quick-Check und Haus-Check geführt (services/mcp/einrichtung.js) */   /* v6180 · Linien des Hubs lesen und abwählen (services/mcp/linien.js) */

function _schema(w) {
  const p = JSON.parse(JSON.stringify(w.parameter || { type: 'object', properties: {} }));
  p.type = 'object'; p.properties = p.properties || {};
  if ((w.stufe === 'kostet' || w.stufe === 'schreiben') && !p.properties.bestaetigt) {
    p.properties.bestaetigt = { type: 'boolean', description: w.stufe === 'kostet'
      ? 'true NUR nach dem ausdrücklichen Ja des Nutzers zur genannten Preisansage'
      : 'true, wenn der Nutzer die Rückfrage des Werkzeugs bestätigt hat' };
  }
  /* v6020 · Einmal-Bestätigung aus naechster_aufruf (services/mcp/bestaetigung.js) */
  if ((w.stufe === 'kostet' || w.stufe === 'schreiben') && !p.properties.bestaetigung) {
    p.properties.bestaetigung = { type: 'string', description: 'Einmal-Bestätigung aus naechster_aufruf der Rückfrage, unverändert übernehmen. '
      + 'Nie selbst erzeugen, nie ohne das Ja des Nutzers senden.' };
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
    if (w.stufe === 'kostet') text += ' — In Claude: nur mit naechster_aufruf aus der Preisansage (bestaetigt und bestaetigung) nach dem Ja des Nutzers.';
    out.push({ name: w.name, title: _titel(w.name), description: text, inputSchema: _schema(w),
      annotations: { title: _titel(w.name), readOnlyHint: nurLesen, destructiveHint: !nurLesen && !!UEBERSCHREIBT[w.name],
        idempotentHint: nurLesen, openWorldHint: w.stufe === 'kostet' } });
  });
  EIGENE.forEach((w) => out.push({ name: w.name, title: w.titel, description: w.beschreibung, inputSchema: _schema(w),
    annotations: Object.assign({ title: w.titel, readOnlyHint: w.stufe !== 'schreiben' && w.stufe !== 'kostet', destructiveHint: false, idempotentHint: w.name !== 'pdf_erstellen', openWorldHint: false }, w.annotations || {}) }));
  return require('./mcp/pflege').anwenden(out);   /* v6000 · Werkzeugpflege: Wann nehmen / Wann nicht, Parametertexte (services/mcp/pflege.js) */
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
    userId: z.user_id, zugangId: z.zugang_id || null, kanal: (z && z.kanal) || 'mcp', basis: basis, protokoll: [],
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
      this._angebotNeu = true;   /* v6020 · die Preisansage stellt den Token für den Abruf aus */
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

/* Prüfer-Haken: ersetzt NUR die Ausführung des Werkzeugs (nach Schema-Prüfung und Bestätigung), nie das Tor.
   fn(ctx, name, args, modus) → Ergebnis; modus 'vorschau' darf null liefern (dann Vorschau = Argumente). */
let _ausfuehrer = null;
function _setzeAusfuehrer(fn) { _ausfuehrer = typeof fn === 'function' ? fn : null; }

/**
 * aufrufen(zugang, name, args, basis, opt) -> { ergebnis, fehler: bool, ctx? }
 * zugang: Zeile aus mcpZugang.pruefen (user_id, zugang_id, zustand), dazu kanal ('mcp' | 'hub' | 'alexa', Vorgabe mcp)
 * opt.intern: Aufruf aus einem Werkzeug heraus, dessen eigener Aufruf schon bestätigt bzw. als Vorschau läuft
 *             (quickcheck_uebernehmen → objekt_anlegen, quickcheck_zuordnen → felder_aendern). Von außen nie setzbar.
 *
 * v6020 · Reihenfolge für jeden Kanal gleich:
 *   1. Schema-Prüfung der Argumente (services/mcp/schemaPruefen.js) → sonst isError, nichts ausgeführt
 *   2. schreiben/kostet: Bestätigung nur mit Einmal-Token aus der gezeigten Rückfrage (services/mcp/bestaetigung.js)
 *   3. Ausführung, danach stellt eine Preisansage den Token für den Abruf aus
 */
async function _aufrufen(zugang, name, args, basis, opt) {
  opt = opt || {};
  const B = require('./mcp/bestaetigung');
  const w = finde(name);
  if (!w) return { fehler: true, ergebnis: { fehler: 'Unbekanntes Werkzeug: ' + name } };
  const a = Object.assign({}, args && typeof args === 'object' && !Array.isArray(args) ? args : {});

  /* 1 · Schema */
  const sp = require('./mcp/schemaPruefen');
  const sf = sp.pruefen(_schema(w), a);
  if (sf.length) return { fehler: true, ergebnis: sp.fehlerErgebnis(name, sf) };

  const ctx = ctxAus(zugang, basis);
  let ergebnis;
  const kanal = B.kanalSchluessel(zugang);
  ctx._kanal = kanal;   /* v7170 · Folge-Token aus einem Werkzeug (akquise_anfragen: „gesendet“ melden ohne zweite Rückfrage) */
  const pflichtig = (w.stufe === 'schreiben' || w.stufe === 'kostet') && opt.intern !== true;

  /* Objektgrenze des Plans: schon vor der Rückfrage (wie POST /objects) */
  if (w.name === 'objekt_anlegen' && !_ausfuehrer) {   /* mit Prüfer-Haken ersetzt der Haken die Datenbank */
    const g = await _objektGrenze(ctx.userId);
    if (g) return { fehler: false, ergebnis: { ok: false, nicht_ausgefuehrt: true, grenze_erreicht: true, anzahl: g.anzahl, grenze: g.grenze,
      hinweis: 'Die Objektgrenze des Pakets ist erreicht (' + g.anzahl + ' von ' + g.grenze + '). Nichts angelegt. Mehr Objekte gibt es mit einem größeren Paket (pakete_und_preise).' } };
  }

  /* 2 · Bestätigung */
  let ausfuehrenMit = null;
  if (pflichtig) {
    const token = a.bestaetigung, wollte = a.bestaetigt === true;
    delete a.bestaetigung; delete a.bestaetigt;
    const e = wollte && token
      ? B.einloesen({ userId: ctx.userId, kanal: kanal, name: name, args: a, token: token, angebot: w.stufe === 'kostet' ? ctx._angebot : null })
      : { ok: false, grund: token ? 'ohne_bestaetigt' : (wollte ? 'ohne_token' : 'erster_aufruf') };
    if (token && !wollte) B.einloesen({ userId: ctx.userId, kanal: kanal, name: name, args: a, token: token });   /* auch so verbraucht */
    if (!e.ok) {
      const grundText = B.GRUND[e.grund];
      if (w.stufe === 'kostet') {
        return { fehler: false, ctx: ctx, ergebnis: { ok: false, nicht_ausgefuehrt: true, bestaetigung_noetig: true, grund: e.grund,
          hinweis: (ctx._angebot ? 'Dieser Abruf kostet Kontingent und wurde NICHT ausgeführt' + (grundText ? ' (' + grundText + ')' : '') + '. '
            : 'Es liegt keine Preisansage vor (oder sie ist älter als 30 Minuten). Nichts abgerufen, nichts verbraucht. ')
            + 'Rufe zuerst marktbericht_preis mit stufe (bzw. marktpreis_ohne_objekt) auf, nenne dem Nutzer Stufe, Inhalt und Kosten, '
            + 'und sende erst nach seinem ausdrücklichen Ja genau den naechster_aufruf aus dieser Preisansage.' } };
      }
      /* schreiben: Vorschau rechnen (schreibt nie), Token ausstellen */
      let v;
      try {
        if (_ausfuehrer) { const x = await _ausfuehrer(ctx, name, a, 'vorschau'); v = x == null ? { ergebnis: null } : (x.abbruch !== undefined || x.ergebnis !== undefined ? x : { ergebnis: x }); }
        else v = await B.vorschau(w, ctx, a);
      } catch (err) {
        if (err && err.mehrdeutig) {
          return { fehler: false, ctx: ctx, ergebnis: { ok: false, nicht_ausgefuehrt: true, rueckfrage: true, kandidaten: err.mehrdeutig, grund: err.grund || undefined, hinweis: bot().HINWEIS_RUECKFRAGE } };
        }
        return { fehler: true, ctx: ctx, ergebnis: { ok: false, nicht_ausgefuehrt: true, fehler: String((err && err.message) || err).slice(0, 400) } };
      }
      const eigeneFrage = v.frage || ctx.bestaetigung || (v.ergebnis && v.ergebnis.bestaetigungsfrage) || null;
      ctx.bestaetigung = null;
      if (v.abbruch !== undefined) {
        const r = v.abbruch && typeof v.abbruch === 'object' ? Object.assign({}, v.abbruch) : { ok: false, hinweis: String(v.abbruch || 'Nichts ausgeführt.') };
        delete r.bestaetigungsfrage;
        /* v6050c · ein reiner Lese-Aufruf eines schreibenden Werkzeugs (jahresabgleich_gefuehrt ohne antworten) bleibt ok: er hat nichts
           zu bestätigen und schreibt nachweislich nicht. Das Kennzeichen setzt nur das Werkzeug selbst (nie aus den Argumenten). */
        if (r.nur_lesen === true && r.ok === true) { delete r.nur_lesen; return { fehler: false, ctx: ctx, ergebnis: r }; }
        delete r.nur_lesen;
        r.nicht_ausgefuehrt = true; if (r.ok !== false) r.ok = false;
        return { fehler: false, ctx: ctx, ergebnis: r };
      }
      const t = B.ausstellen({ userId: ctx.userId, kanal: kanal, name: name, args: a, daten: v.ausfuehren ? { args: v.ausfuehren } : null });
      const vorschauErg = v.ergebnis && typeof v.ergebnis === 'object' ? Object.assign({}, v.ergebnis) : null;
      if (vorschauErg) { delete vorschauErg.bestaetigungsfrage; delete vorschauErg.hinweis_claude; }
      return { fehler: false, ctx: ctx, ergebnis: { ok: false, nicht_ausgefuehrt: true, bestaetigung_noetig: true,
        grund: e.grund !== 'erster_aufruf' ? e.grund : undefined,
        frage: B.frage(w, name, a, eigeneFrage),
        vorschau: { werkzeug: name, argumente: a, ergebnis: vorschauErg || undefined },
        naechster_aufruf: { name: name, arguments: Object.assign({}, a, { bestaetigt: true, bestaetigung: t.token }) },
        gueltig_bis: t.gueltig_bis,
        hinweis: (grundText && e.grund !== 'erster_aufruf' ? 'Nicht ausgeführt, weil ' + grundText + '. ' : '') + B.HINWEIS } };
    }
    /* gültig: mit bestaetigt ausführen, bei gespeicherter Ausführung mit genau den Angaben der Vorschau */
    ausfuehrenMit = e.daten && e.daten.args ? Object.assign({}, e.daten.args) : null;
    a.bestaetigt = true;
    if (w.stufe === 'kostet') {
      ctx.angebotObjekt = ctx._angebot.objekt || null;
      ctx.angebotStufe = ctx._angebot.stufe || null;
      ctx.angebotFrei = ctx._angebot.frei || null;
      delete a.bestaetigt;
    }
  } else if (opt.intern !== true) {
    delete a.bestaetigung;
  }

  const aus = ausfuehrenMit ? Object.assign(ausfuehrenMit, { bestaetigt: true }) : a;
  try {
    ergebnis = _ausfuehrer ? await _ausfuehrer(ctx, name, aus, 'ausfuehren') : await w.fn(ctx, aus);
  } catch (e) {
    if (e && e.mehrdeutig) {
      ergebnis = { ok: false, rueckfrage: true, kandidaten: e.mehrdeutig, grund: e.grund || undefined,
        hinweis: bot().HINWEIS_RUECKFRAGE };   /* v5950 */
    } else {
      return { fehler: true, ergebnis: { fehler: String((e && e.message) || e).slice(0, 400) }, ctx: ctx };
    }
  }
  if (ergebnis && typeof ergebnis === 'object') {
    /* 3 · Preisansage: Token für genau diesen Abruf */
    if (B.ABRUF_NACH[name] && ctx._angebotNeu && ctx._angebot && ctx.bestaetigung && opt.intern !== true) {
      const abruf = B.ABRUF_NACH[name];
      const t = B.ausstellen({ userId: ctx.userId, kanal: kanal, name: abruf, args: {}, angebot: B.angebotSchluessel(ctx._angebot),
        bisMs: (ctx._angebot.zeit || Date.now()) + ANGEBOT_MS });
      ergebnis.bestaetigung_noetig = true;
      ergebnis.frage = B.frage(null, abruf, {}, ctx.bestaetigung);
      ergebnis.naechster_aufruf = { name: abruf, arguments: { bestaetigt: true, bestaetigung: t.token } };
      ergebnis.gueltig_bis = t.gueltig_bis;
    }
    if (ctx.bestaetigung) {
      ergebnis.bestaetigungsfrage = String(ctx.bestaetigung).replace(/\*/g, '');
      ergebnis.hinweis_claude = 'Stelle dem Nutzer diese Frage SELBST (in Claude schickt DealPilot keine Nachricht). '
        + 'Erst nach seinem ausdrücklichen Ja genau naechster_aufruf senden (mit bestaetigt und bestaetigung, Argumente unverändert).';
    }
    if (ctx.berichtPdfLink && !ergebnis.pdf_link) ergebnis.pdf_link = ctx.berichtPdfLink;
    if (ctx.pdfAuftrag) ergebnis.hinweis_pdf = 'Für ein PDF des Berichts pdf_erstellen mit art "marktbericht" aufrufen.';
  }
  return { fehler: false, ergebnis: ergebnis, ctx: ctx };
}

/* v6040 · so_sagen und Zählung (services/mcp/soSagen.js): aus dem Ergebnis selbst, für Claude, Hub und Alexa gleich.
   Befund Makler-Hub 04.12.2026: auf „Wie viele Objekte im Bestand?“ fehlte nach dem Kürzen die Zählung. */
async function aufrufen(zugang, name, args, basis, opt) {
  const r = await _aufrufen(zugang, name, args, basis, opt);
  /* v6150 · Nachbereitung: Pipeline-Zuordnung, Hinweis auf die MPI-Einstellung, Herkunft aus Unterlagen (services/mcp/steuerung.js) */
  if (r && !r.fehler && r.ergebnis && typeof r.ergebnis === 'object' && !Array.isArray(r.ergebnis) && !_ausfuehrer) {
    r.ergebnis = await require('./mcp/steuerung').nachbereiten(r.ctx || { userId: zugang && zugang.user_id, kanal: (zugang && zugang.kanal) || 'mcp', basis: basis }, name, args, r.ergebnis);
  }
  if (r && r.ergebnis && typeof r.ergebnis === 'object' && !Array.isArray(r.ergebnis)) r.ergebnis = require('./mcp/soSagen').ergaenzen(name, r.ergebnis);
  return r;
}

module.exports = { checklistePunkte, INHALT_WERKZEUGE, STEUERPOSTEN, NICHT_GESPEICHERT, liste, finde, aufrufen, ctxAus, zustandAus, _schema, _setzeAusfuehrer, downloadAblegen, downloadHolen, _downloadAltern, PDF_ARTEN, EIGENE, AUSGELASSEN };
module.exports.EIGENE.push(...require('./mcp/visuell').WERKZEUGE);   /* v5970 · Steckbrief, Vergleich, Score im Detail, Quick-Check mit Ansicht (services/mcp/visuell.js) */
require('./mcp/steuerung').registrieren(module.exports.EIGENE);   /* v6150 · Einstellung MPI-Automatik, Datei öffnen, Hülle Quick-Check mit MPI (services/mcp/steuerung.js), NACH visuell */
