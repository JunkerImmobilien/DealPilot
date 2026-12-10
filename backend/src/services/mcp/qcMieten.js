'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/qcMieten.js — v7310 · Mieten je Wohnung ohne angelegtes Objekt (Quick-Check, gelesene Mieterliste)
 *
 * Marcel 10.12.2026 (Runde 2, Reste aus v7290):
 *   b) Leerstand im Quick-Check selbst erkennen, mit Hinweis und dem Angebot „Soll ich mit x €/m² für die leere Einheit neu rechnen?“,
 *      mit dem Satz aus dem Kern.
 *   c) „Welche Mieten habe ich im Schnitt?“ im Quick-Check ohne Objekt: dieselbe Tabelle, Balken und CSV wie mietpotenzial_objekt.
 *
 * KEINE ZWEITE RECHNUNG. Aus der gelesenen Mieterliste eines Einlese-Vorgangs (mcp_einlesen, Datei der Art mietaufstellung,
 * dateien[].einheiten_liste, seit v7310 von dokumente.js leseEine gehalten, ohne Mieternamen) entsteht ein Objekt im Format der App
 * (data._mfh.einheiten wie unterlagen.js einheitenAus, Spiegel unten), dazu Anschrift, Baujahr und Art aus den Feldern des Vorgangs.
 * Gerechnet wird mit mieterhoehung.rechnenDaten (Rechenkern der App, dieselbe Mietleiter wie mietpotenzial_objekt), die Karten baut
 * mietpotenzial.karte. Nichts wird gespeichert.
 * ═══════════════════════════════════════════════════════════════════════════ */

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a)
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w; }
function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/\s|€|%/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
function datumIso(v) {
  const t = String(v == null ? '' : v).trim();
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return m ? m[0] : null;
}

/** Was von einer Zeile der Mieterliste am Vorgang bleibt (dokumente.js leseEine): nie Namen, nur diese Felder. */
const FELDER = ['nr', 'lage', 'nutzung', 'wfl_m2', 'zimmer', 'kaltmiete_eur', 'kueche_miete_eur', 'status', 'mietbeginn', 'vertragsart', 'letzte_erhoehung'];
function zeileHalten(w) {
  if (!w || typeof w !== 'object') return null;
  const o = {};
  FELDER.forEach((k) => {
    if (w[k] == null || w[k] === '') return;
    o[k] = typeof w[k] === 'number' ? w[k] : String(w[k]).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, k === 'lage' ? 60 : 30);
  });
  return Object.keys(o).length ? o : null;
}

/* Spiegel von frontend/js/unterlagen.js einheitenAus(typ 'mietaufstellung'): Stellplätze, Garagen, Keller sind keine Einheiten */
const VERTRAG = { unbefristet: 'unbefristet', staffel: 'staffel', index: 'index', zeitmiete: 'zeitmiete', gewerbe: 'gewerbe' };
function einheitenAus(liste) {
  const aus = [];
  (Array.isArray(liste) ? liste : []).forEach((w, i) => {
    if (!w) return;
    const art = String(w.nutzung || w.art || '').toLowerCase();
    if (/stellplatz|garage|keller/.test(art)) return;
    const e = { nr: String(w.nr || (i + 1)).replace(/^(we|wohnung|nr\.?)\s*/i, ''), lage: w.lage || '' };
    if (/gewerbe/.test(art)) e.art = 'gewerbe';
    if (zahl(w.wfl_m2)) e.wfl = String(w.wfl_m2).replace('.', ',');
    if (zahl(w.kaltmiete_eur) > 0) { e.ist = String(Math.round(zahl(w.kaltmiete_eur) * 100) / 100).replace('.', ','); e.status = 'vermietet'; }
    if (String(w.status || '').toLowerCase() === 'leer') e.status = 'leer';
    if (VERTRAG[w.vertragsart]) e.mv_art = VERTRAG[w.vertragsart];
    if (datumIso(w.mietbeginn)) e.mv_beginn = datumIso(w.mietbeginn);
    if (datumIso(w.letzte_erhoehung)) e.mv_letzte_erhoehung = datumIso(w.letzte_erhoehung);
    aus.push(e);
  });
  return aus;
}

/** Eigener Einlese-Vorgang → Objekt im Format der App, oder { fehlt } mit Grund. */
async function objektAusVorgang(userId, vorgangId) {
  if (!UUID.test(String(vorgangId || ''))) return { fehlt: 'Die Kennung des Vorgangs fehlt (vorgang aus unterlagen_hochladen bzw. akquise_expose).' };
  const r = await D.query('SELECT id, status, ergebnis FROM mcp_einlesen WHERE id = $1 AND user_id = $2', [vorgangId, userId]);
  if (!r || !r.rowCount) return { fehlt: 'Vorgang nicht gefunden (nur eigene Vorgänge).' };
  const e = _json(r.rows[0].ergebnis) || {};
  const dateien = Array.isArray(e.dateien) ? e.dateien : [];
  const ml = dateien.filter((x) => x && x.typ === 'mietaufstellung' && Array.isArray(x.einheiten_liste) && x.einheiten_liste.length);
  if (!ml.length) {
    const alt = dateien.some((x) => x && x.typ === 'mietaufstellung');
    return { fehlt: alt ? 'Die Mieterliste wurde vor v7310 gelesen, die Wohnungen sind am Vorgang nicht gehalten. Bitte die Mieterliste noch einmal hochladen (unterlagen_hochladen).'
      : 'Im Vorgang ist keine Mieterliste bzw. Mietaufstellung gelesen. Ohne sie kennt DealPilot die Wohnungen nicht.' };
  }
  const d = {};
  (Array.isArray(e.felder) ? e.felder : []).forEach((f) => { const w = f && f.werte && f.werte[0]; if (w && w.wert != null && d[f.feld] == null) d[f.feld] = w.wert; });
  /* nur, was die Mietleiter liest: Anschrift, Baujahr, Art, Ausstattung bleibt leer (wie ein neues Objekt) */
  const data = { str: d.str || '', hnr: d.hnr || '', plz: d.plz || '', ort: d.ort || '', baujahr: d.baujahr || '', objart: d.objart || 'MFH',
    _mfh: { einheiten: einheitenAus(ml[0].einheiten_liste) } };
  return { o: { id: null, objektnummer: null, data: data, vorgang: vorgangId }, datei_nr: ml[0].nr || null, status: r.rows[0].status };
}

/** Durchschnitt der vermieteten Wohnungen (€/m²), wie die Kopfzeile einer Mieterliste. */
function schnitt(karten) {
  const v = (karten || []).filter((k) => k.status !== 'leer' && k.art !== 'gewerbe' && k.ist_monat > 0 && k.wfl_m2 > 0);
  const ist = v.reduce((a, k) => a + k.ist_monat, 0), fl = v.reduce((a, k) => a + k.wfl_m2, 0);
  const leer = (karten || []).filter((k) => k.status === 'leer' && k.art !== 'gewerbe');
  return { vermietet: v.length, leer: leer.length, ist_monat: Math.round(ist * 100) / 100, flaeche_vermietet_m2: Math.round(fl * 100) / 100,
    ist_qm: fl > 0 ? Math.round(ist / fl * 100) / 100 : null, flaeche_leer_m2: Math.round(leer.reduce((a, k) => a + (k.wfl_m2 || 0), 0) * 100) / 100 };
}

/** v7330 · Karten der Mietleiter (mietpotenzial.karte) → Eingabe „wohnungen“ für QcAuswertung.mietpotenzial (teileLeerstand).
 *  Nur Summen aus dem Kern, keine eigene Rechnung: Bestand = vermietete Einheiten (Ist und zulässig in drei Jahren, Gewerbe ohne
 *  Änderung), leer = je leere Wohnung der Satz bei Neuvermietung (karte.leerstand), alle_neu_monat = Ziel aller Einheiten.
 *  Ohne leere Wohnung null: dann rechnet der Quick-Check wie bisher. */
function teileAus(karten) {
  const r2 = (x) => Math.round(x * 100) / 100;
  const K = Array.isArray(karten) ? karten : [];
  const leer = K.filter((k) => k.status === 'leer' && k.art !== 'gewerbe' && k.leerstand && k.wfl_m2 > 0);
  if (!leer.length) return null;
  const v = K.filter((k) => k.status !== 'leer' && k.ist_monat > 0);
  const ist = v.reduce((a, k) => a + k.ist_monat, 0);
  const zul = v.reduce((a, k) => a + (k.zulaessig_monat != null ? k.zulaessig_monat : k.ist_monat), 0);
  const fl = v.reduce((a, k) => a + (k.wfl_m2 || 0), 0);
  const alle = K.reduce((a, k) => a + (k.neuvermietung && k.neuvermietung.monat > 0 ? k.neuvermietung.monat : (k.status === 'leer' ? 0 : (k.zulaessig_monat != null ? k.zulaessig_monat : k.ist_monat || 0))), 0);
  return { quelle: 'mietleiter', bestand: { ist_monat: r2(ist), zulaessig_monat: r2(zul), flaeche_m2: r2(fl), wohnungen: v.length },
    leer: leer.map((k) => ({ nr: k.nr, wfl_m2: k.wfl_m2, satz_qm: k.leerstand.satz_qm, monat: k.leerstand.monat })),
    bremse_gilt: leer[0].mietpreisbremse != null ? leer[0].mietpreisbremse : null, alle_neu_monat: r2(alle) };
}

/** v7330 · Mietleiter aus gespeichertem Objekt (data._mfh.einheiten) bzw. aus Daten der App (Mieterliste des Imports im Quick-Check).
 *  o = { id, objektnummer, data }. Gibt { karten, teile } oder null. Nichts gespeichert. */
async function teileFuerDaten(ctx, o) {
  const MP = require('./mietpotenzial');
  const MH = require('./mieterhoehung');
  const r = await MH.rechnenDaten(ctx, o);
  if (!r || !r.mfh || !r.zeilen.length) return null;
  const karten = r.zeilen.map((z) => MP.karte(z, r.mfh));
  return { karten: karten, teile: teileAus(karten) };
}

/** v7310 · Für quickcheck_auswertung: Leerstand je Wohnung aus der Mieterliste des Vorgangs, mit dem Satz aus dem Kern (Mietleiter wie
 *  mietpotenzial_objekt) und dem fertigen Neu-Rechnen-Aufruf (nettokaltmiete_monat plus Miete der leeren Einheiten). Nichts gespeichert. */
async function fuerQuickcheck(ctx, vorgangId, eingaben) {
  const MP = require('./mietpotenzial');
  /* v7400b · eingaben.angebot_qm = Angebotsmiete des Quick-Checks (QcAuswertung.angebotQm), dann Neuvermietung der leeren Wohnung
     wie in der App (v7410: Oberwert × Faktor, der Marktdurchschnitt nur als Einordnung) */
  const r = await MP.rechnenVorgang(ctx, vorgangId, undefined, eingaben && eingaben.angebot_qm > 0 ? { qm: eingaben.angebot_qm } : null);
  if (!r || !r.karten) return r && r.fehlt ? { gelesen: false, hinweis: r.fehlt } : null;
  const s = schnitt(r.karten);
  const leer = r.karten.filter((k) => k.leerstand);
  const plus = Math.round(leer.reduce((a, k) => a + (k.leerstand.monat || 0), 0) * 100) / 100;
  const de = (x) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const out = { gelesen: true, vorgang: vorgangId, aus: 'Mieterliste des Vorgangs (Datei ' + (r.datei_nr || '') + ')',
    wohnungen: r.karten.length, vermietet: s.vermietet, leer: s.leer, ist_monat: s.ist_monat, ist_qm_vermietet: s.ist_qm,
    schnitt_text: s.vermietet ? 'Ist im Schnitt ' + de(s.ist_qm) + ' €/m² über ' + s.vermietet + ' vermietete Wohnungen (' + de(s.flaeche_vermietet_m2) + ' m²)'
      + (s.leer ? ', ' + s.leer + ' leer (' + de(s.flaeche_leer_m2) + ' m²)' : '') + '.' : null,
    leerstand: leer.map((k) => ({ einheit: k.nr, wfl_m2: k.wfl_m2, satz_qm: k.leerstand.satz_qm, monat: k.leerstand.monat, text: k.leerstand.text, frage: k.leerstand.frage })),
    mieten_je_wohnung: { werkzeug: 'mietpotenzial_objekt', arguments: { einlesen_vorgang: vorgangId }, text: 'Tabelle, Balken und CSV je Wohnung' } };
  out.teile = teileAus(r.karten);   /* v7330 · Bestand und Neuvermietung getrennt, an QcAuswertung.mietpotenzial (o.wohnungen) */
  const nkm = eingaben && Number(eingaben.nettokaltmiete_monat);
  out.ist_uebernahme = istAus(nkm, s.ist_monat, plus);   /* v7370 · was beim Übernehmen als Ist gilt (nie die Neuvermietung der leeren Wohnung) */
  if (leer.length && plus > 0 && nkm > 0) {
    /* Nur anbieten, wenn die Nettokaltmiete des Quick-Checks die leere Einheit nicht schon enthält (Ist der Mieterliste) */
    const enthalten = Math.abs(nkm - s.ist_monat) > 1 && nkm >= s.ist_monat + plus - 1;
    if (!enthalten) {
      const args = Object.assign({}, eingaben.args || {}, { nettokaltmiete_monat: Math.round((nkm + plus) * 100) / 100 });
      out.neu_rechnen = { name: 'quickcheck_auswertung', arguments: args, plus_monat: plus,
        text: 'Mit ' + leer.map((k) => 'Wohnung ' + k.nr + ' zu ' + de(k.leerstand.satz_qm) + ' €/m²').join(' und ') + ' steigt die Nettokaltmiete um ' + de(plus) + ' € auf ' + de(nkm + plus) + ' € im Monat.' };
    }
  }
  return out;
}

/** v7370 · Ist beim Übernehmen. Marcel 10.12.2026: „wenn man es übernimmt das normale der ist zustand übernommen wird“.
 *  Nach „Neu rechnen“ (v7310) trägt die Nettokaltmiete des Quick-Checks die Neuvermietung der leeren Einheiten (Lindenallee 14:
 *  3.660 + 600,48 = 4.260,48 €), und quickcheck_uebernehmen schrieb sie als Ist. Liegt die Miete um genau diesen Betrag über der
 *  Ist-Miete der Mieterliste, gilt die Miete ohne ihn (Stellplatz, Küche und Sonstiges, die in der Liste nicht stehen, bleiben drin).
 *  Rein, ohne Datenbank. nkm = Miete des Quick-Checks, istListe = Ist der vermieteten Wohnungen, plusLeer = Neuvermietung der leeren. */
function istAus(nkm, istListe, plusLeer) {
  const r2 = (x) => Math.round(x * 100) / 100;
  const de = (x) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (!(nkm > 0)) return { monat: null, korrigiert: false };
  if (!(plusLeer > 0) || !(istListe > 0)) return { monat: r2(nkm), korrigiert: false };
  const ohne = r2(nkm - plusLeer);
  if (Math.abs(nkm - istListe) > 1 && nkm >= istListe + plusLeer - 1 && ohne >= istListe - 1) {
    return { monat: ohne, korrigiert: true, mit_neuvermietung_monat: r2(nkm), neuvermietung_leer_monat: r2(plusLeer),
      text: 'Die Nettokaltmiete von ' + de(nkm) + ' € enthält die Neuvermietung der leeren Wohnung (' + de(plusLeer) + ' €). Übernommen wird das Ist: '
        + de(ohne) + ' € im Monat, die leere Wohnung bleibt leer.' };
  }
  return { monat: r2(nkm), korrigiert: false };
}

/** v7370 · Für quickcheck_uebernehmen: Ist-Miete und Wohnungen (Format der App, _mfh.einheiten) aus der Mieterliste des Vorgangs.
 *  Nichts gespeichert. null, wenn der Vorgang keine gehaltene Mieterliste hat. */
async function istFuerUebernahme(ctx, vorgangId, nkm) {
  const MP = require('./mietpotenzial');
  const r = await MP.rechnenVorgang(ctx, vorgangId);
  if (!r || !r.karten) return null;
  const s = schnitt(r.karten);
  const plus = Math.round(r.karten.filter((k) => k.leerstand).reduce((a, k) => a + (k.leerstand.monat || 0), 0) * 100) / 100;
  const ist = istAus(Number(nkm), s.ist_monat, plus);
  const einheiten = (r.o && r.o.data && r.o.data._mfh && Array.isArray(r.o.data._mfh.einheiten)) ? r.o.data._mfh.einheiten : [];
  return Object.assign({}, ist, { ist_liste_monat: s.ist_monat, vermietet: s.vermietet, leer: s.leer, einheiten: einheiten });
}

/** v7370 · Wohnungen mit Ist und Leerstand aus der Mieterliste eines Vorgangs fürs Übernehmen (einlesen_uebernehmen), Format der App.
 *  Nur bei Objektarten mit Einheiten (ETW, EFH, DHH, RH nicht, wie object-actions.js) und nur, wenn das Ziel noch keine Einheiten führt
 *  (erfasste Einheiten werden nie überschrieben). Rein. */
function einheitenFuerUebernahme(dateien, objart, zielDaten) {
  if (/^(ETW|EFH|DHH|RH)$/i.test(String(objart || '').trim())) return null;
  const alt = zielDaten && _json(zielDaten._mfh);
  if (alt && Array.isArray(alt.einheiten) && alt.einheiten.length) return null;
  const ml = (Array.isArray(dateien) ? dateien : []).filter((x) => x && x.typ === 'mietaufstellung' && Array.isArray(x.einheiten_liste) && x.einheiten_liste.length);
  if (!ml.length) return null;
  const e = einheitenAus(ml[0].einheiten_liste);
  return e.length ? e : null;
}

module.exports = { objektAusVorgang, einheitenAus, zeileHalten, schnitt, fuerQuickcheck, teileAus, teileFuerDaten, istAus, istFuerUebernahme, einheitenFuerUebernahme, FELDER, _setzeDeps };
