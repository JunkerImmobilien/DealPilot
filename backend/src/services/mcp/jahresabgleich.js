'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/jahresabgleich.js — v6050c · geführter Jahresabgleich im Connector
 *
 * Marcel 04.12.2026: „… und einen geführten Jahresabgleich.“ `jahresabschluss` (v6030) zeigt die fünf Schritte der App auf einmal,
 * `jahresabschluss_festschreiben` schreibt fest. Hier geht es Schritt für Schritt wie im Assistenten der App
 * (frontend/js/jahresabschluss.js): Miete, Wert, Haus & Belege, Steuer, Festschreiben. Je Schritt: was gespeichert ist, was fehlt,
 * die eine Frage und die Felder.
 *
 * Gespeichert wird NUR über dieselben Felder wie das Jahresbuch der App (frontend/js/jahresbuch.js schreiben/setzen):
 *   _jahre[J].nkm_j (Kaltmiete des Jahres, wirklich eingenommen), .leer_monate, .rs_ist (Restschuld laut Kontoauszug), .steuer_status
 *   (leer = geplant), .geaendert_am. Sperren wie die App (feldGesperrtRein): Miete-Felder nicht, wenn Miete festgeschrieben ist,
 *   rs_ist nicht, wenn alle vier Schritte fest sind, steuer_status nicht, wenn Steuer fest ist. Nur vergangene Jahre.
 * Schreiben nur mit der Einmal-Bestätigung (services/mcp/bestaetigung.js VORSCHAU 'fn'): ohne bestaetigt kommt die Rückfrage mit alt
 * und neu, ein Aufruf ohne antworten liest nur. Der Wert eines Jahres bleibt in der App (dort mit dem Marktbericht). Festschreiben
 * läuft über jahresabschluss_festschreiben (eigene Rückfrage).
 * ═══════════════════════════════════════════════════════════════════════════ */
const { query } = require('../../db/pool');
const J = () => require('./jahr');
const W = () => require('../mcpWerkzeuge');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const heuteJahr = () => new Date().getFullYear();
function json(v) { if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } } return v || null; }
function zahlEin(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/\s|€/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const alsText = (n) => String(Math.round(n * 100) / 100).replace('.', ',');   /* wie die Eingabe im Jahresbuch: Komma als Dezimal */
const STATUS = { geplant: 'geplant', erklaert: 'erklärt', bescheid: 'Bescheid' };
const NAMEN = { miete: 'Miete', wert: 'Wert', haus: 'Haus & Belege', steuer: 'Steuer', fest: 'Festschreiben' };
/* antwort-Schlüssel → Feld im Jahresbuch, Schritt, Sperre */
const FELDER = {
  miete_ist_jahr: { feld: 'nkm_j', schritt: 'miete', sperre: 'miete', label: (j) => 'Kaltmiete ' + j + ', wirklich eingenommen (€ im Jahr)', pruefe: (n) => n >= 0 && n < 1e8 },
  leer_monate: { feld: 'leer_monate', schritt: 'miete', sperre: 'miete', label: () => 'Leerstand im Jahr (Monate)', pruefe: (n) => n >= 0 && n <= 12 },
  restschuld_ist: { feld: 'rs_ist', schritt: 'miete', sperre: '*', label: (j) => 'Restschuld laut Kontoauszug zum 31.12.' + j + ' (€)', pruefe: (n) => n >= 0 && n < 1e9 },
  steuerstand: { feld: 'steuer_status', schritt: 'steuer', sperre: 'steuer', label: (j) => 'Stand der Steuer ' + j + ' (geplant, erklaert, bescheid)', text: true }
};
/* v6210 · Marcel 05.12.2026 „ja, aber über den MCP“: Posten der Anlage V des Jahres wie im Reiter Steuer (tax.js dpSteuerSetzen:
   _tax_overrides['y'+J][feld] = gerundeter Betrag, eigene Angabe löscht die Herkunft wie unterlagen-eingang.js herkunftSetzen).
   Nur, wenn das Jahr in der Zeitleiste liegt (gespeicherter Satz in tax_records), nicht bei festgeschriebener Steuer.
   Ergebnis und Steuerwirkung rechnet NUR die App (tax.js _computeYearTotal) beim nächsten Speichern, hier wird nichts gerechnet. */
const ANLAGE = {
  kaltmiete_anlage_v: { feld: 'einnahmen_km', label: (j) => 'Mieteinnahmen (Kaltmiete) ' + j + ' in der Anlage V (€)' },
  umlagen: { feld: 'einnahmen_nk', label: (j) => 'Umlagen ' + j + ', von den Mietern gezahlte Nebenkosten (€)' },
  schuldzinsen: { feld: 'schuldzinsen', label: (j) => 'Schuldzinsen ' + j + ' laut Zinsbescheinigung (€)' },
  nebenkosten_umlagefaehig: { feld: 'nk_umlf', label: (j) => 'Umlagefähige Nebenkosten ' + j + ' (€)' },
  nebenkosten_nicht_umlagefaehig: { feld: 'nk_n_umlf', label: (j) => 'Nicht umlagefähige Nebenkosten ' + j + ' (€)' },
  erhaltungsaufwand: { feld: 'erhaltungsaufwand', label: (j) => 'Erhaltungsaufwand ' + j + ', Reparaturen (€)' },
  hausverwaltung: { feld: 'hausverwaltung', label: (j) => 'Hausverwaltung ' + j + ' (€)' },
  kontofuehrung: { feld: 'kontofuehrung', label: (j) => 'Kontoführung ' + j + ' (€)' }
};
const ANLAGE_FELD = Object.fromEntries(Object.keys(ANLAGE).map((k) => [ANLAGE[k].feld, k]));
function gesperrt(fest, sperre) {
  if (sperre === '*') return ['miete', 'steuer', 'wert', 'haus'].every((k) => !!fest[k]);
  return !!fest[sperre];
}

async function jahresabgleich_gefuehrt(ctx, a) {
  a = a || {};
  const heute = heuteJahr();
  const jahr = a.jahr != null ? Math.round(Number(a.jahr)) : heute - 1;
  if (!UUID.test(String(a.id || ''))) return { ok: false, art: 'jahresabgleich', hinweis: 'id des Objekts fehlt (objekte_liste).' };
  if (!(jahr >= 2000 && jahr < heute)) return { ok: false, art: 'jahresabgleich', hinweis: 'Der Jahresabgleich geht für abgeschlossene Jahre (2000 bis ' + (heute - 1) + '), wie in DealPilot.' };
  const ja = await J().jahresabschluss(Object.assign({}, ctx), { id: a.id, jahr: jahr });
  if (!ja || !ja.ok) return Object.assign({}, ja || { ok: false }, { art: 'jahresabgleich' });
  const o = ja.objekte && ja.objekte[0];
  if (!o) return { ok: false, art: 'jahresabgleich', jahr: jahr, hinweis: 'Für dieses Objekt gibt es ' + jahr + ' keinen Bestand (erst ab „Gewonnen“ und dem Kaufjahr).' };
  const r = await query('SELECT id, data, version FROM objects WHERE id = $1 AND user_id = $2', [o.id, ctx.userId]);
  if (!r.rowCount) return { ok: false, art: 'jahresabgleich', gefunden: false, hinweis: 'Objekt nicht gefunden.' };
  const z = r.rows[0]; z.data = json(z.data) || {};
  const alle = json(z.data._jahre) || {};
  const jb = alle[String(jahr)] || {};
  const fest = jb.fest && typeof jb.fest === 'object' ? jb.fest : {};
  /* v6210 · gespeicherter Satz des Jahres und eigene Angaben der Anlage V */
  let trJ = null;
  try { trJ = (await J().verlaufRoh(ctx.userId, { id: o.id })).find((t) => Number(t.year) === jahr) || null; } catch (e) { trJ = null; }
  const ovAlle = json(z.data._tax_overrides) || {};
  const ovJ = ovAlle['y' + jahr] && typeof ovAlle['y' + jahr] === 'object' ? ovAlle['y' + jahr] : {};
  const anlageWert = (feld) => (typeof ovJ[feld] === 'number' ? { wert: ovJ[feld], eigen: true } : (trJ && trJ[feld] != null && Number.isFinite(Number(trJ[feld])) ? { wert: Math.round(Number(trJ[feld]) * 100) / 100, eigen: false } : null));
  /* Vorschläge der Unterlagen für dieses Jahr, die in der Anlage V fehlen (wie jahresabschluss.js unterlagenOffen; führt ViVi die Belege, keine) */
  const viviFuehrt = (o.checkliste || []).some((p) => p.punkt === 'Abgleich mit ViVi');
  const vorschlaege = [];
  if (!viviFuehrt) {
    const aus = json(z.data._dok_auswertung) || {};
    const je = {};
    (Array.isArray(aus.dokumente) ? aus.dokumente : []).filter((x) => x && !x.entfernt).forEach((x) => (Array.isArray(x.steuer) ? x.steuer : []).forEach((st) => {
      if (!st || Number(st.jahr) !== jahr || !(Number(st.betrag) > 0) || !st.feld) return;
      if (!je[st.feld] || Number(st.betrag) > je[st.feld].betrag) je[st.feld] = { feld: st.feld, wort: st.wort || st.feld, betrag: Number(st.betrag), quelle: x.label || x.datei || 'Unterlage' };
    }));
    Object.keys(je).forEach((f) => { const w = anlageWert(f); if (w && (Number(w.wert) || 0) + 1 < je[f].betrag) vorschlaege.push(Object.assign({ ist: w.wert }, je[f])); });
  }

  /* ── Antworten: prüfen, Rückfrage, nach dem Ja schreiben ── */
  const ant = a.antworten && typeof a.antworten === 'object' ? a.antworten : null;
  let gespeichert = null;
  if (ant && Object.keys(ant).length) {
    const aend = [], abgewiesen = [];
    const anlageAend = [];   /* v6210 · {feld, wert, quelle?} */
    const anlageSetzen = (feld, n, label, quelle) => {
      if (fest.steuer) { abgewiesen.push(label + ': Steuer ' + jahr + ' ist festgeschrieben, Freigeben geht nur in DealPilot'); return; }
      const w = anlageWert(feld);
      if (!w) { abgewiesen.push(label + ': für ' + jahr + ' ist in DealPilot noch keine Anlage V gespeichert (Objekt einmal im Reiter Steuer öffnen und speichern)'); return; }
      const neu = Math.round(n);
      if (Math.round(w.wert) === neu) return;
      anlageAend.push({ feld: feld, wert: neu, quelle: quelle || null });
      aend.push({ antwort: ANLAGE_FELD[feld] || feld, feld: 'Anlage V ' + feld, label: label, alt: String(Math.round(w.wert)) + (w.eigen ? '' : ' (Vorschlag der App)'), neu: String(neu) + (quelle ? ' (aus ' + quelle + ')' : ''), _anlage: true });
    };
    Object.keys(ant).forEach((k) => {
      if (k === 'unterlagen_uebernehmen') {
        if (ant[k] === true || ant[k] === 'true') {
          if (!vorschlaege.length) abgewiesen.push('unterlagen_uebernehmen: keine Werte aus Unterlagen offen');
          vorschlaege.forEach((v) => anlageSetzen(v.feld, v.betrag, (W().STEUERPOSTEN[v.feld] || v.wort) + ' ' + jahr, v.quelle));
        }
        return;
      }
      if (ANLAGE[k]) {
        const n = zahlEin(ant[k]);
        if (n == null || !(n >= 0 && n < 1e8)) { abgewiesen.push(k + ': keine gültige Zahl'); return; }
        anlageSetzen(ANLAGE[k].feld, n, ANLAGE[k].label(jahr));
        return;
      }
      const f = FELDER[k];
      if (!f) { abgewiesen.push(k + ': unbekannt (erlaubt: ' + Object.keys(FELDER).concat(Object.keys(ANLAGE), ['unterlagen_uebernehmen']).join(', ') + ')'); return; }
      if (gesperrt(fest, f.sperre)) { abgewiesen.push(k + ': ' + (f.sperre === '*' ? 'das Jahr' : NAMEN[f.sperre]) + ' ist festgeschrieben, Freigeben geht nur in DealPilot'); return; }
      let neu;
      if (f.text) {
        const s = String(ant[k] || '').toLowerCase().replace('ä', 'ae').replace('erklärt', 'erklaert');
        if (!STATUS[s]) { abgewiesen.push(k + ': geplant, erklaert oder bescheid'); return; }
        neu = s === 'geplant' ? '' : s;
      } else {
        const n = zahlEin(ant[k]);
        if (n == null || !f.pruefe(n)) { abgewiesen.push(k + ': keine gültige Zahl'); return; }
        neu = alsText(n);
      }
      const alt = jb[f.feld] == null ? '' : String(jb[f.feld]);
      if (alt === neu) return;
      aend.push({ antwort: k, feld: f.feld, label: f.label(jahr), alt: alt === '' ? (f.text ? 'geplant' : 'leer') : (f.text ? STATUS[alt] || alt : alt), neu: neu === '' ? (f.text ? 'geplant' : 'leer') : (f.text ? STATUS[neu] || neu : neu), _wert: neu });
    });
    if (!aend.length) return { ok: false, art: 'jahresabgleich', id: o.id, jahr: jahr, abgewiesen: abgewiesen.length ? abgewiesen : undefined,
      hinweis: abgewiesen.length ? 'Nichts gespeichert: ' + abgewiesen.join('. ') + '.' : 'Nichts zu ändern, die Werte stehen schon so im Jahresbuch.' };
    const vorschau = { objekt: { adresse: o.adresse, objektnummer: o.objektnummer }, jahr: jahr, aenderungen: aend.map((x) => ({ feld: x.label, alt: x.alt, neu: x.neu })),
      abgewiesen: abgewiesen.length ? abgewiesen : undefined,
      folge: anlageAend.length ? 'Ergebnis und Steuerwirkung ' + jahr + ' rechnet DealPilot neu, sobald du das Objekt öffnest und speicherst (Reiter Steuer).'
        + (jb.steuer_status === 'erklaert' || jb.steuer_status === 'bescheid' ? ' Die Steuer ' + jahr + ' ist als ' + STATUS[jb.steuer_status] + ' gekennzeichnet.' : '') : undefined };
    if (a.bestaetigt !== true) {
      return Object.assign({ ok: false, art: 'jahresabgleich', rueckfrage: true, nicht_ausgefuehrt: true, id: o.id }, vorschau,
        { hinweis: 'NICHTS gespeichert. Nenne Objekt, Jahr und die Änderungen (alt, neu) und frag den Nutzer. Erst nach seinem Ja naechster_aufruf senden.' });
    }
    const neuJb = Object.assign({}, jb);
    aend.filter((x) => !x._anlage).forEach((x) => { if (x._wert === '') delete neuJb[x.feld]; else neuJb[x.feld] = x._wert; });
    neuJb.geaendert_am = new Date().toISOString();
    const daten = Object.assign({}, z.data, { _jahre: Object.assign({}, alle, { [String(jahr)]: neuJb }) });
    if (anlageAend.length) {
      /* wie tax.js _setYearOverride (Zahl) und unterlagen-eingang.js herkunftSetzen (Unterlage: Herkunft, eigene Angabe: Herkunft weg) */
      const yk = 'y' + jahr;
      const ovNeu = JSON.parse(JSON.stringify(ovAlle));
      ovNeu[yk] = Object.assign({}, ovNeu[yk] || {});
      const einRoh = z.data._dok_eingang, einStr = typeof einRoh === 'string';
      const ein = json(einRoh) || {};
      if (!ein.herkunft || typeof ein.herkunft !== 'object') ein.herkunft = {};
      anlageAend.forEach((x) => {
        ovNeu[yk][x.feld] = x.wert;
        if (x.quelle) (ein.herkunft[yk] = ein.herkunft[yk] || {})[x.feld] = { quelle: 'Unterlage', dok: x.quelle, am: new Date().toISOString().slice(0, 10), betrag: x.wert };
        else if (ein.herkunft[yk] && ein.herkunft[yk][x.feld]) { delete ein.herkunft[yk][x.feld]; if (!Object.keys(ein.herkunft[yk]).length) delete ein.herkunft[yk]; }
      });
      daten._tax_overrides = typeof z.data._tax_overrides === 'string' ? JSON.stringify(ovNeu) : ovNeu;
      if (einRoh != null || anlageAend.some((x) => x.quelle)) daten._dok_eingang = einStr ? JSON.stringify(ein) : ein;
    }
    const w = await query('UPDATE objects SET data = $3::jsonb, updated_at = now(), version = version + 1 '
      + 'WHERE id = $1 AND user_id = $2 AND version = $4 AND kunden_freigabe_id IS NULL RETURNING version', [z.id, ctx.userId, JSON.stringify(daten), z.version]);
    if (!w.rowCount) return { ok: false, art: 'jahresabgleich', id: o.id, jahr: jahr, hinweis: 'Das Objekt wurde inzwischen geändert (oder ist ein schreibgeschützter Kundenstand). Nichts gespeichert. Neu lesen und noch einmal fragen.' };
    gespeichert = vorschau.aenderungen;
    return jahresabgleich_gefuehrt(Object.assign({}, ctx, { _gespeichert: gespeichert }), { id: o.id, jahr: jahr, schritt: a.schritt });
  }

  /* ── Ansicht des Schritts ── */
  const reihe = ['miete', 'wert', 'haus', 'steuer', 'fest'];
  const offen = (o.schritte || []).find((s) => s.stand === 'offen' || s.stand === 'teilweise' || s.stand === 'in_der_app');
  const schritt = reihe.indexOf(a.schritt) >= 0 ? a.schritt : (offen ? offen.schritt : 'fest');
  const feldAus = (k) => { const f = FELDER[k]; const v = jb[f.feld]; return { antwort: k, label: f.label(jahr), aktuell: v == null || v === '' ? (f.text ? 'geplant' : null) : (f.text ? STATUS[v] || v : String(v)),
    gesperrt: gesperrt(fest, f.sperre) || undefined, art: f.text ? 'auswahl' : 'zahl', auswahl: f.text ? Object.keys(STATUS) : undefined }; };
  const pi = o.jahresbuch || {};
  const aus = { ok: true, art: 'jahresabgleich', id: o.id, jahr: jahr, objekt: { adresse: o.adresse, objektnummer: o.objektnummer, status_text: o.status_text },
    schritte: o.schritte, schritt: schritt, schritt_name: NAMEN[schritt], gespeichert: ctx._gespeichert || undefined, link: o.link,
    nur_lesen: ctx._gespeichert ? undefined : true };   /* liest nur: geht ohne Rückfrage zurück (mcpWerkzeuge.aufrufen, abbruch-Zweig) */
  if (schritt === 'miete') {
    aus.frage = 'Wie viel Kaltmiete ist ' + jahr + ' wirklich eingegangen, wie viele Monate stand etwas leer, und wie hoch war die Restschuld zum 31.12. laut Kontoauszug?';
    aus.nur_in_der_app = 'Mieterhöhungen trägst du in DealPilot im Reiter Miete ein.';
    aus.sprung = J().sprungLinks(ctx.basis, o.id, jahr).mieterhoehungen;
    aus.felder = ['miete_ist_jahr', 'leer_monate', 'restschuld_ist'].map(feldAus);
    aus.zahlen = { miete_plan: pi.miete_plan != null ? pi.miete_plan : null, miete_ist: pi.miete_ist != null ? pi.miete_ist : null, miete_quelle: pi.miete_quelle || null,
      restschuld_plan: pi.restschuld_plan != null ? pi.restschuld_plan : null, restschuld_ist: pi.restschuld_ist != null ? pi.restschuld_ist : null };
  } else if (schritt === 'wert') {
    let mb = null;
    try { const f = await require('./marktbericht').fuerObjekt(ctx.userId, o.id, 1); mb = f.ok && f.berichte[0] ? f.berichte[0] : null; } catch (e) { mb = null; }
    aus.frage = 'Den Wert des Jahres setzt du in DealPilot (Jahresabgleich, Schritt Wert), dort mit dem Marktbericht. Hier siehst du den neuesten Bericht.';
    aus.felder = [];
    aus.marktbericht = mb;
    aus.aktion = mb ? { werkzeug: 'marktbericht_anzeigen', argumente: { id: o.id, report_id: mb.report_id }, text: 'Marktbericht anzeigen' } : { werkzeug: 'marktbericht_preis', argumente: { id: o.id }, text: 'Preis eines Marktberichts' };
  } else if (schritt === 'haus') {
    aus.frage = (o.unterlagen_fehlen || []).length ? 'Für ' + jahr + ' fehlen noch Unterlagen. Lade sie hoch, DealPilot liest sie und legt sie im Objekt ab.' : 'Alle Unterlagen für ' + jahr + ' liegen vor.';
    aus.felder = [];
    aus.unterlagen_fehlen = o.unterlagen_fehlen || [];
    aus.checkliste = (o.checkliste || []).filter((p) => /Erhaltung|Hausgeld|Nebenkosten|Grundsteuer|Versicherung/.test(p.punkt)).map((p) => ({ punkt: p.punkt, stand: p.stand }));
    aus.aktion = { werkzeug: 'unterlagen_hochladen', argumente: { id: o.id, jahr: jahr }, text: 'Unterlagen hochladen' };
  } else if (schritt === 'steuer') {
    aus.frage = 'Wie ist der Stand der Steuer ' + jahr + ': geplant, erklärt oder Bescheid? Und stimmen die Posten der Anlage V (Mieteinnahmen, Schuldzinsen laut Zinsbescheinigung, '
      + 'Nebenkosten, Erhaltung, Verwaltung)? Frag fehlende Beträge einzeln ab.' + (vorschlaege.length ? ' Aus den Unterlagen liegen ' + vorschlaege.length + ' Werte bereit (unterlagen_uebernehmen).' : '');
    aus.felder = [feldAus('steuerstand')].concat(Object.keys(ANLAGE).map((k) => { const w = anlageWert(ANLAGE[k].feld);
      return { antwort: k, label: ANLAGE[k].label(jahr), aktuell: w ? String(Math.round(w.wert)) : null, herkunft: w ? (w.eigen ? 'eigene Angabe' : 'Vorschlag der App') : 'keine Anlage V gespeichert',
        gesperrt: fest.steuer || !w || undefined, art: 'zahl' }; }));
    aus.vorschlaege = vorschlaege.length ? vorschlaege.map((v) => ({ feld: v.feld, name: W().STEUERPOSTEN[v.feld] || v.wort, betrag: v.betrag, ist: v.ist, aus: v.quelle })) : undefined;
    aus.sprung = J().sprungLinks(ctx.basis, o.id, jahr).anlage_v;
    aus.nur_in_der_app = 'Ergebnis und Steuerwirkung rechnet DealPilot (Reiter Steuer) beim Speichern. Weitere Posten und Sonderumlagen trägst du dort ein.';
    aus.zahlen = o.steuer ? { einnahmen: o.steuer.einnahmen, werbungskosten: o.steuer.werbungskosten, ergebnis_vv: o.steuer.ergebnis_vv, steuerwirkung: o.steuer.steuerwirkung } : null;
    aus.checkliste = (o.checkliste || []).filter((p) => p.stand !== 'erledigt' && p.stand !== 'nicht_noetig').map((p) => ({ punkt: p.punkt, stand: p.stand })).slice(0, 10);
  } else {
    const schon = Object.keys(fest).filter((k) => fest[k]);
    aus.frage = schon.length === 4 ? 'Das Jahr ' + jahr + ' ist festgeschrieben.' : 'Sollen die Schritte für ' + jahr + ' festgeschrieben werden? Danach lassen sie sich nur in DealPilot wieder freigeben.';
    aus.felder = [];
    aus.schon_fest = schon;
    aus.aktion = schon.length === 4 ? null : { werkzeug: 'jahresabschluss_festschreiben', argumente: { id: o.id, jahr: jahr }, text: 'Jahr festschreiben' };
  }
  const i = reihe.indexOf(schritt);
  aus.naechster_schritt = i < reihe.length - 1 ? { schritt: reihe[i + 1], name: NAMEN[reihe[i + 1]] } : null;
  /* v6210 · Fortschritt und Abschluss wie jahresabschluss (abschluss.fortschritt, zusammenfassung) */
  if (o.abschluss) { aus.fortschritt = o.abschluss.fortschritt; aus.zusammenfassung = o.abschluss.zusammenfassung; aus.steuer_hinweis = o.abschluss.steuer_hinweis; }
  aus.voriger_schritt = i > 0 ? { schritt: reihe[i - 1], name: NAMEN[reihe[i - 1]] } : null;
  aus.hinweis = 'Geführter Jahresabgleich ' + jahr + ', Schritt ' + NAMEN[schritt] + '. Stelle dem Nutzer die frage. Antworten mit jahresabgleich_gefuehrt {id, jahr, schritt, antworten} '
    + 'speichern (erst Rückfrage, dann nach seinem Ja naechster_aufruf). Danach naechster_schritt. Beträge unverändert, nichts schätzen, keine Steuerberatung.';
  return aus;
}

function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Kein Jahresabgleich.';
  const t = ['## Jahresabgleich ' + e.jahr + ' · ' + e.objekt.adresse, (e.schritte || []).map((s) => (s.schritt === e.schritt ? '**' + s.name + '**' : s.name) + ' (' + String(s.stand).replace(/_/g, ' ') + ')').join(' → ')];
  if (e.zusammenfassung) t.push('**' + e.zusammenfassung + '**');
  if (e.gespeichert) t.push('Gespeichert: ' + e.gespeichert.map((x) => x.feld + ' ' + x.alt + ' → ' + x.neu).join(', '));
  t.push('**' + e.frage + '**');
  if (e.felder && e.felder.length) t.push(e.felder.map((f) => '- ' + f.label + ': ' + (f.aktuell == null ? 'leer' : f.aktuell) + (f.gesperrt ? ' (festgeschrieben)' : '')).join('\n'));
  if (e.zahlen) t.push(Object.keys(e.zahlen).filter((k) => e.zahlen[k] != null).map((k) => '- ' + k.replace(/_/g, ' ') + ': ' + e.zahlen[k]).join('\n'));
  if (e.unterlagen_fehlen && e.unterlagen_fehlen.length) t.push('**Fehlt noch**\n' + e.unterlagen_fehlen.map((u) => '- ' + u.unterlage).join('\n'));
  if (e.aktion) t.push('Weiter: ' + e.aktion.text + ' (' + e.aktion.werkzeug + ')');
  if (e.naechster_schritt) t.push('Nächster Schritt: ' + e.naechster_schritt.name);
  return t.join('\n\n');
}

const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID aus objekte_liste' };
const WERKZEUG = {
  name: 'jahresabgleich_gefuehrt', stufe: 'schreiben', fn: jahresabgleich_gefuehrt, titel: 'Jahresabgleich geführt', ansicht: true,
  beschreibung: 'Führt Schritt für Schritt durch den Jahresabgleich eines Bestandsobjekts wie der Assistent in DealPilot: Miete (Kaltmiete des Jahres, Leerstand, '
    + 'Restschuld laut Kontoauszug), Wert (in der App, mit Marktbericht), Haus & Belege (fehlende Unterlagen hochladen), Steuer (Stand geplant, erklärt, Bescheid, '
    + 'Posten der Anlage V wie Schuldzinsen, Nebenkosten, Erhaltung, Verwaltung und Werte aus Unterlagen übernehmen, Ergebnis rechnet DealPilot beim Speichern), '
    + 'Festschreiben. Ohne antworten liest es den Schritt (Frage, gespeicherte Werte, Felder). Mit antworten speichert es ins Jahresbuch, erst nach der Rückfrage '
    + 'und dem Ja des Nutzers. Nur vergangene Jahre, festgeschriebene Schritte bleiben gesperrt. Wann nehmen: bei „mach mit mir den Jahresabgleich 2025“, '
    + '„geh mit mir das Jahr durch“, für den Knopf Jahresabgleich im Steckbrief. Wann nicht: für die Übersicht aller Objekte eines Jahres (jahresabschluss), '
    + 'nur zum Festschreiben (jahresabschluss_festschreiben) oder für das laufende Jahr.',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  parameter: { type: 'object', properties: { id: OBJEKT_ID, jahr: { type: 'integer', description: 'abgeschlossenes Jahr, ohne Angabe das Vorjahr' },
    schritt: { type: 'string', enum: ['miete', 'wert', 'haus', 'steuer', 'fest'], description: 'ohne Angabe der erste offene Schritt' },
    antworten: { type: 'object', description: 'nur was der Nutzer genannt hat: miete_ist_jahr (€ im Jahr), leer_monate, restschuld_ist (€), steuerstand (geplant, erklaert, bescheid)',
      properties: { miete_ist_jahr: { type: ['number', 'string'], description: 'Kaltmiete des Jahres, wirklich eingenommen, in Euro' },
        leer_monate: { type: ['number', 'string'], description: 'Monate Leerstand im Jahr (0 bis 12)' },
        restschuld_ist: { type: ['number', 'string'], description: 'Restschuld laut Kontoauszug zum 31.12. in Euro' },
        steuerstand: { type: 'string', enum: Object.keys(STATUS), description: 'geplant, erklaert oder bescheid' },
        kaltmiete_anlage_v: { type: ['number', 'string'], description: 'Schritt steuer: Mieteinnahmen (Kaltmiete) des Jahres in der Anlage V, in Euro' },
        umlagen: { type: ['number', 'string'], description: 'Schritt steuer: von den Mietern gezahlte Nebenkosten (Umlagen), in Euro' },
        schuldzinsen: { type: ['number', 'string'], description: 'Schritt steuer: Schuldzinsen laut Zinsbescheinigung, in Euro' },
        nebenkosten_umlagefaehig: { type: ['number', 'string'], description: 'Schritt steuer: umlagefähige Nebenkosten, in Euro' },
        nebenkosten_nicht_umlagefaehig: { type: ['number', 'string'], description: 'Schritt steuer: nicht umlagefähige Nebenkosten, in Euro' },
        erhaltungsaufwand: { type: ['number', 'string'], description: 'Schritt steuer: Erhaltungsaufwand (Reparaturen), in Euro' },
        hausverwaltung: { type: ['number', 'string'], description: 'Schritt steuer: Kosten der Hausverwaltung, in Euro' },
        kontofuehrung: { type: ['number', 'string'], description: 'Schritt steuer: Kontoführung, in Euro' },
        unterlagen_uebernehmen: { type: 'boolean', description: 'Schritt steuer: die Werte aus den Unterlagen (vorschlaege) in die Anlage V übernehmen' } }, additionalProperties: false } },
  required: ['id'], additionalProperties: false },
  ausgabe: { type: 'object', required: ['ok', 'art'], properties: { ok: { type: 'boolean' }, art: { type: 'string' }, hinweis: { type: ['string', 'null'] }, jahr: { type: ['integer', 'null'] },
    schritt: { type: ['string', 'null'] }, schritte: { type: 'array' }, frage: { type: ['string', 'null'] }, felder: { type: 'array' } } }
};

module.exports = { WERKZEUG, jahresabgleich_gefuehrt, markdown, FELDER, ANLAGE };
