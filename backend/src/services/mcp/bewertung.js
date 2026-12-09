'use strict';
/* ════════════════════════════════════════════════════════════════════════════
 * services/mcp/bewertung.js — v7220 · Wohnung bewerten im Connector: Lage, Kauf- und Mietpreise je m², ortsübliche Vergleichsmiete
 * mit Aufbau und Investor-Ansatz, die drei Bewertungsstufen nach Datenlage. Ansicht ui://dealpilot/bewertung-v7220.html
 *
 * Marcel 09.12.2026: „Wenn wir über den MCP eine Wohnung bewerten, sollen wir je nach Datenlage immer alle 3 Marktbewertungen machen
 * können … NUR mit der Adresse eine Marktpreisindikation bekommen und wissen, welchen m²-Preis und welche Mieten man dort erzielen kann …
 * die ortsübliche Vergleichsmiete: die Spanne, was wir als Investor ansetzen können und wie sich das zusammensetzt. Gerne visuell, mit Karten.“
 *
 * KEINE ZWEITE RECHNUNG. Dieses Werkzeug kostet nichts und rechnet nichts Eigenes:
 *   · Miete: dieselbe Route wie der Reiter Miete und das Werkzeug mietspiegel (GET /mietspiegel über mietspiegelHolen, immer nur_frei,
 *     Abfrage aus dem gespiegelten Kern msMerkmalPaare über mcp/mietspiegel.js routeAnfrage). Ohne Baujahr oder Wohnfläche die Miettabelle
 *     der App (GET /mietspiegel/raster, wie das Werkzeug miettabelle), daraus nur unterster und oberster Wert und der Median der Mittelwerte.
 *     Investor-Ansatz = ziel_maximum der Route (Oberwert, Neuvermietung mit Bremse +10 %, sonst Faktor der Kontoeinstellung), Kennzeichnung
 *     aus strategie.HOCHRECHNUNG. Aufbau (Treppe) aus den Feldern der Route: Tabellenfeld vor Zu-/Abschlägen und die Zu-/Abschläge einzeln
 *     (werte.feld_basis, werte.bausteine, v7220 im mb-Backend), bei der Näherung Ausgangswert aus der Zensusmiete und Abgleich. M8: bei einem
 *     gesperrten Gemeinde-Mietspiegel nur der EINE Wert, kein Tabellenfeld, keine Zu-/Abschlagsbeträge.
 *   · Kauf: amtliche Durchschnittspreise je Baujahrsklasse (Register, GET /register/probe kennzahl durchschnittspreis, v7220), sonst der
 *     amtliche Vergleichsfaktor, wenn er mit den Angaben rechnet (sonst seine fehlenden Merkmale als Rückfrage). Nie ein Nachbarort, nie
 *     ein Landesmittel, nie ein Marktwert in Euro aus einem Gemeindemittel.
 *   · Lage: Geokodierung und Kartenbild über das mb-Backend (/geocode, /static-map, derselbe Dienst wie das Deckblatt des Profi-PDFs),
 *     Einwohner, Mietpreisbremse und Kappungsgrenze aus /schnell/ort. Das Kartenbild geht nur in _meta (dealpilot/karte), nie in den Text.
 *   · Stufen: Pflichtangaben je Stufe aus telegramMarktService.fehlendeAngaben (dieselbe Liste wie der Reiter Objekt), ohne Objekt Stufe 1
 *     mit den Pflichtangaben von marktpreis_ohne_objekt (agentWerkzeuge._freiAus). Abgerufen wird hier NIE: der nächste Schritt ist die
 *     Preisansage (marktbericht_preis bzw. marktpreis_ohne_objekt), danach Regel (4): Preis nennen, Ja, naechster_aufruf.
 * Kundentexte ohne Gedankenstrich und Semikolon, keine Portal- oder Anbieternamen, keine Produktpreise.
 * ════════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/bewertung-v7220.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'bewertung.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-bewertung', title: 'DealPilot Bewertung', mimeType: UI_MIME,
  description: 'Wohnung bewerten: Karte der Lage, Kauf- und Mietpreise je m² als Spanne, Aufbau der ortsüblichen Vergleichsmiete bis zum Investor-Ansatz, die drei Bewertungsstufen mit fehlenden Angaben (MCP App).' };
const WERKZEUGE_MIT_ANSICHT = ['wohnung_bewerten'];
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

const MB_BASE = (process.env.MB_BACKEND_URL || 'http://mb-backend:4000/api/v1/marktbericht').replace(/\/+$/, '');
function mbr() { return require('../../routes/marktbericht'); }
function MS() { return require('./mietspiegel'); }
const STANDARD = {
  mbJson: async (pfad, q) => { const r = await mbr().mbHolen(pfad, q); return r && r.status === 200 ? r.data : null; },
  mbBild: async (pfad, q) => {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 8000);
    try {
      const r = await fetch(MB_BASE + pfad + '?' + new URLSearchParams(q).toString(), { signal: ac.signal });
      if (!r.ok) return null;
      const typ = String(r.headers.get('content-type') || '');
      if (!/^image\/(png|jpeg|webp)/.test(typ)) return null;
      const b = Buffer.from(await r.arrayBuffer());
      return b.length > 0 && b.length < 400000 ? 'data:' + typ.split(';')[0] + ';base64,' + b.toString('base64') : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  },
  mietspiegel: async (uid, qo) => { const r = await mbr().mietspiegelHolen(uid, qo, { nurFrei: true }); return r && r.status === 200 && r.data && !r.data.error ? r.data : null; },
  raster: async (uid, qo) => { const r = await mbr().mietspiegelRasterHolen(uid, qo, { nurFrei: true }); return r && r.status === 200 && r.data && !r.data.error ? r.data : null; },
  objekt: (uid, id) => MS()._objekt(uid, id),
  ags: (a, d) => MS()._ags(a, d),
  faktorOhne: (uid) => MS()._faktorOhne(uid),
  routeAnfrage: (werte, o) => MS().routeAnfrage(werte, o),
  merkmalPaare: (w) => MS()._merkmalPaare(w),
  wohnung: (s, wfl) => MS()._wohnung(s, wfl),
  kopf: (s) => MS()._mietspiegelKopf(s),
  fehlendeAngaben: (d, s) => require('../telegramMarktService').fehlendeAngaben(d, s),
  stufenNamen: () => require('../telegramMarktService').STUFEN,
  freiAus: (a) => require('../agentWerkzeuge')._freiAus(a),
  berichte: (uid, id) => require('../telegramMarktService').berichte(uid, id),
  hochrechnung: () => require('./strategie').HOCHRECHNUNG
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ARTEN = ['ETW', 'EFH', 'ZFH', 'MFH', 'DHH', 'RH'];
function zahl(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
function median(l) { const s = l.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); if (!s.length) return null; const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
const qmText = (x) => (x == null ? '' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €/m²');
const kaufText = (x) => (x == null ? '' : Number(x).toLocaleString('de-DE', { maximumFractionDigits: 0 }) + ' €/m²');
function datumDe(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : (s || null); }

/* ── Adresse aus Argumenten bzw. Objekt: Straße mit Hausnummer, PLZ, Ort ── */
function adresseAus(a, d) {
  let str = '', hnr = '', plz = '', ort = '';
  const frei = String(a.adresse || '').trim();
  const m = /^(.+?)[,\s]+(\d{5})\s+(.+)$/.exec(frei);
  if (m) {
    const sh = /^(.*?)\s+(\d+\s?[a-zA-Z]?(?:\s?-\s?\d+)?)$/.exec(m[1].replace(/,\s*$/, '').trim());
    if (sh) { str = sh[1]; hnr = sh[2]; } else str = m[1].replace(/,\s*$/, '').trim();
    plz = m[2]; ort = m[3].trim();
  } else if (frei && !a.strasse) {
    const sh = /^(.*?)\s+(\d+\s?[a-zA-Z]?)$/.exec(frei);
    if (sh) { str = sh[1]; hnr = sh[2]; } else ort = frei;
  }
  if (a.strasse) {
    const sh = /^(.*?)\s+(\d+\s?[a-zA-Z]?(?:\s?-\s?\d+)?)$/.exec(String(a.strasse).trim());
    if (sh) { str = sh[1]; hnr = sh[2]; } else str = String(a.strasse).trim();
  }
  if (a.hnr) hnr = String(a.hnr).trim();
  if (a.plz) plz = String(a.plz).replace(/\D/g, '');
  if (a.ort) ort = String(a.ort).trim();
  d = d || {};
  if (!str && d.str) str = String(d.str);
  if (!hnr && d.hnr) hnr = String(d.hnr);
  if (!plz && d.plz) plz = String(d.plz).replace(/\D/g, '');
  if (!ort && d.ort) ort = String(d.ort);
  str = str.slice(0, 80); hnr = hnr.slice(0, 12); ort = ort.slice(0, 80);
  const strasse = (str + (hnr ? ' ' + hnr : '')).trim();
  const text = [strasse, ((/^\d{5}$/.test(plz) ? plz + ' ' : '') + ort).trim()].filter(Boolean).join(', ');
  return { str, hnr, plz: /^\d{5}$/.test(plz) ? plz : '', ort, strasse, text };
}

/* ── Kauf: amtliche Durchschnittspreise je Baujahrsklasse bzw. Vergleichsfaktor ── */
const DP_ART = { ETW: 'we', EFH: 'efh', ZFH: 'efh' };
async function kaufTeil(ags, art, bj, wfl) {
  const aus = { gefunden: false };
  const dpArt = DP_ART[art || 'ETW'];
  if (dpArt) {
    const alle = await D.mbJson('/register/probe', { ags, kennzahl: 'durchschnittspreis', art: dpArt });
    const e = alle && alle.ergebnis;
    if (e && e.verfuegbar && e.klassen) {
      const passend = bj ? await D.mbJson('/register/probe', { ags, kennzahl: 'durchschnittspreis', art: dpArt, baujahr: String(bj) }) : null;
      const p = passend && passend.ergebnis && passend.ergebnis.verfuegbar && passend.ergebnis.klasse ? passend.ergebnis : null;
      const klassen = Object.keys(e.klassen).map((k) => ({ schluessel: k, bezeichnung: e.klassen[k].bezeichnung || k, eur_qm: zahl(e.klassen[k].preis_eur_qm),
        anzahl: zahl(e.klassen[k].anzahl), wohnflaeche_m2: zahl(e.klassen[k].wohnflaeche_qm), passt: !!(p && p.klasse === k) })).filter((k) => k.eur_qm > 0);
      if (klassen.length) {
        const w = klassen.map((k) => k.eur_qm);
        Object.assign(aus, { gefunden: true, art: 'durchschnittspreis', stufe: e.stufe || 'B',
          titel: 'Amtliche Durchschnittspreise je m² Wohnfläche', objektart: ((e.arten || {})[dpArt] || {}).bezeichnung ? String(e.arten[dpArt].bezeichnung).replace(/\s*\(.*\)\s*$/, '') : (dpArt === 'we' ? 'Wohnungseigentum' : 'freistehende Ein- und Zweifamilienhäuser'),
          gemeinde: e.gemeinde || null, berichtsjahr: e.berichtsjahr || null, stichtag: datumDe(e.stichtag),
          klassen, spanne_eur_qm: { unten: Math.min(...w), oben: Math.max(...w) },
          passend: p ? { bezeichnung: (e.klassen[p.klasse] || {}).bezeichnung || p.klasse, eur_qm: zahl(p.preis_eur_qm) } : null,
          passend_fehlt: bj && !p ? 'Für das Baujahr ' + bj + ' führt die Quelle keine Klasse, ein Wert einer anderen Klasse wird nicht übertragen.' : null,
          herkunft: e.quellenvermerk || 'Gutachterausschuss', quelle_url: e.quelle_url || null, lizenz: e.lizenz || null,
          kennzeichnung: 'Gemeindemittel der Kaufpreise je Baujahrsklasse, zur Einordnung. Kein Vergleichswert und keine Bewertung dieser Wohnung.' });
        return aus;
      }
    }
  }
  const vq = { ags, kennzahl: 'vergleichsfaktor', objektart: art || 'ETW' };
  if (wfl) vq.wfl = String(wfl);
  if (bj) vq.baujahr = String(bj);
  const vf = await D.mbJson('/register/probe', vq);
  const v = vf && vf.ergebnis;
  if (v && v.verfuegbar && v.bezugsgroesse !== 'bgf' && (zahl(v.wert_eur_qm) > 0 || zahl(v.wert) > 0)) {
    const wert = zahl(v.wert_eur_qm) || zahl(v.wert);
    const sp = v.spanne && typeof v.spanne === 'object' ? { unten: zahl(v.spanne.von != null ? v.spanne.von : v.spanne.unten), oben: zahl(v.spanne.bis != null ? v.spanne.bis : v.spanne.oben) } : null;
    return Object.assign(aus, { gefunden: true, art: 'vergleichsfaktor', stufe: v.stufe || 'A', titel: 'Amtlicher Vergleichsfaktor je m² Wohnfläche',
      wert_eur_qm: wert, spanne_eur_qm: sp && sp.unten && sp.oben ? sp : (wert ? { unten: wert, oben: wert } : null),
      herkunft: v.ausschuss || 'Gutachterausschuss', stichtag: datumDe(v.stichtag), berichtsjahr: v.berichtsjahr || null, quelle_url: v.quelle_url || null,
      kennzeichnung: 'Vergleichsfaktor des Gutachterausschusses für die genannten Merkmale. Ein Marktwert dieser Wohnung ist das noch nicht.' });
  }
  if (v && v.grund === 'merkmal_fehlt' && Array.isArray(v.fehlende_merkmale)) {
    aus.vergleichsfaktor_fehlt = v.fehlende_merkmale.map((x) => x.bez || x.merkmal).filter(Boolean);
  }
  aus.weg = 'Für diesen Ort liegt in DealPilot kein amtlicher Kaufpreis je m² vor, der ohne weitere Angaben passt. Den aktuellen Marktdurchschnitt aus Angeboten liefert die Marktpreisindikation (Stufe 1).';
  return aus;
}

/* ── Miete: Vergleichsmiete der Wohnung mit Aufbau und Investor-Ansatz, sonst die Spanne aus der Miettabelle ── */
function aufbauAus(s, w) {
  const v = s.vergleich_wohnung, z = s.ziel_maximum, schritte = [];
  if (!v || !(v.mittel > 0 || v.qm > 0)) return schritte;
  const mitte = zahl(v.mittel) || zahl(v.qm);
  const werte = s.werte || {}, n = s.naeherung || {};
  if (v.quelle === 'mietspiegel' && !s.werte_einzelwert && werte.feld_basis && zahl(werte.feld_basis.mittel) > 0) {
    const basis = zahl(werte.feld_basis.mittel);
    schritte.push({ art: 'basis', text: 'Tabellenfeld des Mietspiegels, Mitte', eur_qm: basis, hinweis: werte.zelle || null });
    let lauf = basis;
    (Array.isArray(werte.bausteine) ? werte.bausteine : []).forEach((b) => {
      const delta = b.art === 'pct' ? r2(basis * zahl(b.wert) / 100) : r2(zahl(b.wert));
      if (!delta) return;
      lauf = r2(lauf + delta);
      schritte.push({ art: delta > 0 ? 'zuschlag' : 'abschlag', text: b.label + (b.art === 'pct' ? ' (' + (b.wert > 0 ? '+' : '') + String(b.wert).replace('.', ',') + ' %)' : ''), delta_eur_qm: delta, eur_qm: lauf });
    });
    const rest = r2(mitte - lauf);
    if (rest && Math.abs(rest) < 0.03 && schritte.length > 1) { const l = schritte[schritte.length - 1]; l.eur_qm = mitte; l.delta_eur_qm = r2(l.delta_eur_qm + rest); }   /* nur Rundung */
    else if (rest && Math.abs(rest) >= 0.01) {
      schritte.push({ art: rest > 0 ? 'zuschlag' : 'abschlag', text: v.haus_zuschlag_pct ? 'Zuschlag für Häuser laut Mietspiegel' : 'weitere Anpassung laut Rechenweg', delta_eur_qm: rest, eur_qm: mitte });
    }
  } else if (v.quelle === 'naeherung' && zahl(n.basis) > 0) {
    schritte.push({ art: 'basis', text: 'Ausgangswert aus der Zensusmiete der Gemeinde (Baujahr und Größe)', eur_qm: zahl(n.basis) });
    const d = r2(mitte - zahl(n.basis));
    if (d) schritte.push({ art: d > 0 ? 'zuschlag' : 'abschlag', text: 'Abgleich an Mietspiegeln der Region (DealPilot-Mietmodell)', delta_eur_qm: d, eur_qm: mitte });
  } else {
    schritte.push({ art: 'basis', text: s.werte_einzelwert ? 'Mietspiegelwert der Stadt (nur der Wert dieser Anfrage)' : (v.etikett || 'Vergleichsmiete'), eur_qm: mitte });
  }
  schritte.push({ art: 'ergebnis', text: 'Ortsübliche Vergleichsmiete der Wohnung, Mitte', eur_qm: mitte, spanne: { unten: zahl(v.unten), oben: zahl(v.oben) } });
  if (z && zahl(z.bestand_max_qm) > 0 && Math.abs(zahl(z.bestand_max_qm) - mitte) >= 0.01) {
    schritte.push({ art: 'investor', text: 'Oberer Wert der Spanne (Bestand, wenn Ausstattung, Lage und Zustand ihn tragen)', delta_eur_qm: r2(zahl(z.bestand_max_qm) - mitte), eur_qm: zahl(z.bestand_max_qm) });
  }
  if (z && zahl(z.neu_max_qm) > 0) {
    const vor = schritte[schritte.length - 1].eur_qm;
    const fk = zahl(z.faktor);
    schritte.push({ art: 'investor', text: 'Neuvermietung' + (z.bremse_gilt ? ' mit Mietpreisbremse (+10 %)' : (fk ? ' ohne Mietpreisbremse (× ' + String(fk).replace('.', ',') + ')' : '')),
      delta_eur_qm: r2(zahl(z.neu_max_qm) - vor), eur_qm: zahl(z.neu_max_qm) });
  }
  return schritte;
}

async function mieteTeil(ctx, werte, ags, wfl, bj) {
  if (wfl > 0 && bj > 1000) {
    const fo = await D.faktorOhne(ctx.userId).catch(() => null);
    const q = D.routeAnfrage(werte, { ags, wfl, ganz: true, faktor_ohne: fo });
    const qo = {}; q.forEach(([k, v]) => { qo[k] = v; });
    const s = await D.mietspiegel(ctx.userId, qo);
    if (!s) return { gefunden: false, fehler: 'Der Mietspiegel-Dienst war gerade nicht erreichbar.' };
    const w = D.wohnung(s, wfl), k = D.kopf(s);
    const v = w.ortsuebliche_vergleichsmiete || null, pm = w.potenzielle_miete || null;
    const aus = { gefunden: !!v, art: 'wohnung', stufe: w.stufe, stufe_text: w.stufe_text,
      mietspiegel: { vorhanden: k.vorhanden, art_text: k.art_text, stand: k.stand, gueltig_ab: k.gueltig_ab, gueltig_bis: k.gueltig_bis, herausgeber: k.herausgeber, link: k.link,
        werte_in_dealpilot: k.werte_in_dealpilot },
      vergleichsmiete: v ? { unten_eur_qm: v.unten_eur_qm, mittel_eur_qm: v.mittel_eur_qm, oben_eur_qm: v.oben_eur_qm, eur_qm: v.eur_qm, ungefaehr: v.ungefaehr,
        eur_monat: v.eur_monat, eur_monat_spanne: v.eur_monat_spanne, einordnung: v.einordnung, herkunft: v.herkunft, genauigkeit: v.genauigkeit } : null,
      investor: pm ? { bestand_mittel_eur_qm: pm.bestand_zulaessig_eur_qm, bestand_oben_eur_qm: pm.bestand_max_eur_qm, neuvermietung_eur_qm: pm.neuvermietung_max_eur_qm,
        neuvermietung_ohne_oberwert_eur_qm: pm.neuvermietung_ohne_oberwert_eur_qm, faktor: pm.faktor_neuvermietung, mietpreisbremse: pm.mietpreisbremse_gilt,
        bedingung: pm.bedingung, texte: pm.texte, kennzeichnung: pm.hochrechnung || D.hochrechnung(), recht: pm.hinweis || 'Orientierung, keine Rechtsberatung.' } : null,
      aufbau: aufbauAus(s, w),
      rechenweg: (w.mietspiegel_feld && w.mietspiegel_feld.rechenweg) || (w.naeherung && w.naeherung.rechenweg) || null,
      hinweise: [].concat(w.mietspiegel_feld && w.mietspiegel_feld.hinweise || [], w.kein_wert_grund || []).slice(0, 6) };
    if (s.werte_einzelwert) aus.einschraenkung = 'Der Mietspiegel dieser Stadt steht unter Rechtevorbehalt. DealPilot gibt nur den einen Wert dieser Anfrage aus, keine Tabelle und keine Zu- oder Abschlagsbeträge.';
    if (s.werte_gesperrt) aus.einschraenkung = 'Für diese Stadt gibt DealPilot die Werte des Mietspiegels nicht aus und rechnet mit der DealPilot-Näherung (Stufe N).';
    if (s.auswahl && (s.auswahl.merkmale || []).length && !werte.ms_merk) aus.merkmale_moeglich = (s.auswahl.merkmale || []).map((x) => ({ merkmal: x.merkmal, label: x.label }));
    if (s.auswahl && (s.auswahl.lage || []).length > 1 && !werte.ms_lage) aus.lage_moeglich = (s.auswahl.lage || []).map((x) => ({ schluessel: x.schluessel, label: x.label, standard: !!x.standard }));
    return aus;
  }
  /* ohne Baujahr oder Wohnfläche: Spanne über die Miettabelle (ohne Modernisierung), mit Baujahr nur dessen Zeile, mit Fläche nur deren Spalte */
  /* dieselbe Abfrage wie das Werkzeug miettabelle (mcp/miettabelle.js): Merkmale ohne die Felder, die das Raster selbst setzt */
  const qo = { ags };
  D.merkmalPaare(werte).filter(([k]) => !/^(mod_punkte|zieljahr|mietstg|markt_qm|baujahr|wfl|wfl_objekt|ist_qm)$/.test(k)).forEach(([k, v]) => { qo[k] = v; });
  const t = await D.raster(ctx.userId, qo);
  if (!t || !Array.isArray(t.zeilen)) return { gefunden: false, fehler: 'Die Miettabelle ließ sich gerade nicht rechnen.' };
  let zeilen = t.zeilen.filter((z) => Number(z.punkte) === 0);
  if (bj > 1000 && zeilen.length) {
    const nah = zeilen.reduce((b, z) => (Math.abs(z.baujahr - bj) < Math.abs(b.baujahr - bj) ? z : b), zeilen[0]);
    zeilen = [nah];
  }
  const zellen = [];
  zeilen.forEach((z) => (z.werte || []).forEach((x) => { if (x && zahl(x.mittel) > 0) zellen.push(Object.assign({ baujahr: z.baujahr }, x)); }));
  const ungefaehr = zellen.some((x) => x.ca);
  let auswahl = zellen;
  if (wfl > 0 && zellen.length) {
    const fl = zellen.reduce((b, x) => (Math.abs(x.wfl - wfl) < Math.abs(b - wfl) ? x.wfl : b), zellen[0].wfl);
    auswahl = zellen.filter((x) => x.wfl === fl);
  }
  if (!auswahl.length) return { gefunden: false, fehler: 'Für diesen Ort ergibt die Miettabelle keinen Wert.', fehlt: ['Baujahr', 'Wohnfläche'] };
  const unten = Math.min(...auswahl.map((x) => zahl(x.unten) || zahl(x.mittel)));
  const oben = Math.max(...auswahl.map((x) => zahl(x.oben) || zahl(x.mittel)));
  const mitte = r2(median(auswahl.map((x) => zahl(x.mittel))));
  const nachBj = {};
  zellen.forEach((x) => { const m = zahl(x.mittel); (nachBj[x.baujahr] = nachBj[x.baujahr] || []).push(m); });
  return { gefunden: true, art: 'ort', stufe: (ungefaehr || t.quelle === 'naeherung') ? 'naeherung_n' : (t.quelle === 'mietspiegel' ? 'mietspiegel' : (t.quelle || null)),
    stufe_text: (ungefaehr || t.quelle === 'naeherung') ? 'DealPilot-Näherung (Stufe N), kein Mietspiegel, nicht amtlich' : (t.quelle === 'mietspiegel' ? 'Mietspiegel der Gemeinde (frei nutzbar)' : (t.etikett || null)),
    spanne_ort: { unten_eur_qm: r2(unten), mittel_eur_qm: mitte, oben_eur_qm: r2(oben), anzahl_felder: auswahl.length,
      gilt_fuer: bj > 1000 ? 'Baujahr um ' + zeilen[0].baujahr + ', alle Wohnungsgrößen, ohne Modernisierung' : (wfl > 0 ? 'Wohnungen um ' + auswahl[0].wfl + ' m², alle Baujahre, ohne Modernisierung' : 'alle Baujahre und Wohnungsgrößen der Miettabelle, ohne Modernisierung') },
    je_baujahr: Object.keys(nachBj).map((b) => ({ baujahr: Number(b), mittel_eur_qm: r2(median(nachBj[b])) })).sort((a, b) => a.baujahr - b.baujahr),
    herkunft: t.herkunft || null, stand: t.stand || null, genauigkeit: t.genauigkeit || null,
    fehlt: [].concat(bj > 1000 ? [] : ['Baujahr'], wfl > 0 ? [] : ['Wohnfläche']),
    kennzeichnung: 'Spanne der ortsüblichen Vergleichsmiete je nach ' + (bj > 1000 ? 'Größe' : (wfl > 0 ? 'Baujahr' : 'Baujahr und Größe')) + '. Mit Baujahr und Wohnfläche nennt DealPilot die Vergleichsmiete der Wohnung, ihren Aufbau und den Investor-Ansatz.' };
}

/* ── Stufen 1 bis 3: was geht, was fehlt, welcher Aufruf als nächstes (abgerufen wird hier nie) ── */
function stufenTeil(o, d, adr, ang) {
  const N = D.stufenNamen() || {};
  const out = [];
  for (const s of [1, 2, 3]) {
    const st = N[s] || {};
    const e = { stufe: s, name: st.name || ('Stufe ' + s), was: st.was || null, kostet_kontingent: true };
    if (o) {
      const f = (D.fehlendeAngaben(d, s) || []).map((x) => x.name || x.id);
      e.abrufbar = !f.length; e.fehlende_angaben = f;
      e.naechster_schritt = f.length ? { werkzeug: 'felder_fehlend', argumente: { id: o.id }, zweck: 'fehlende Angaben finden, dann feld_vorschlag bzw. den Nutzer fragen' }
        : { werkzeug: 'marktbericht_preis', argumente: { id: o.id, stufe: s }, zweck: 'Preisansage mit Kontingent, danach die Rückfrage an den Nutzer' };
    } else if (s === 1) {
      const fr = D.freiAus({ strasse: adr.strasse, plz: adr.plz, ort: adr.ort, objektart: ang.objart || undefined, wohnflaeche: ang.wfl || undefined, baujahr: ang.baujahr || undefined }) || { fehlt: [] };
      e.abrufbar = !fr.fehlt.length; e.fehlende_angaben = fr.fehlt;
      e.naechster_schritt = fr.fehlt.length ? null : { werkzeug: 'marktpreis_ohne_objekt',
        argumente: { strasse: adr.strasse, plz: adr.plz, ort: adr.ort, objektart: ang.objart, wohnflaeche: ang.wfl, baujahr: ang.baujahr },
        zweck: 'Preisansage ohne Objekt, danach die Rückfrage an den Nutzer' };
    } else {
      const pseudo = { objart: ang.objart || '', wfl: ang.wfl || '', baujahr: ang.baujahr || '', plz: adr.plz, ort: adr.ort, str: adr.str, hnr: adr.hnr };
      const f = (D.fehlendeAngaben(pseudo, s) || []).map((x) => x.name || x.id);
      e.abrufbar = false; e.braucht_objekt = true;
      e.fehlende_angaben = ['ein Objekt in DealPilot (Stufe ' + s + ' rechnet mit den Angaben des Objekts)'].concat(f);
      const felder = { str: adr.str || undefined, hnr: adr.hnr || undefined, plz: adr.plz || undefined, ort: adr.ort || undefined, objart: ang.objart || undefined, wfl: ang.wfl || undefined, baujahr: ang.baujahr || undefined };
      Object.keys(felder).forEach((k) => { if (felder[k] === undefined) delete felder[k]; });
      e.naechster_schritt = { werkzeug: 'objekt_anlegen', argumente: { felder }, zweck: 'Objekt anlegen (mit Rückfrage), danach marktbericht_preis mit stufe ' + s };
    }
    out.push(e);
  }
  return out;
}

async function wohnung_bewerten(ctx, args) {
  const a = Object.assign({}, args || {});
  const uid = ctx.userId;
  let o = null, d = {};
  if (a.id) {
    if (!UUID.test(String(a.id))) return { ok: false, art: 'bewertung', hinweis: 'Die id ist keine Objekt-UUID. Erst objekte_liste aufrufen, dann die id übergeben, oder die Adresse nennen.' };
    o = await D.objekt(uid, a.id);
    if (!o) return { ok: false, art: 'bewertung', hinweis: 'Kein eigenes Objekt mit dieser id. Erst objekte_liste aufrufen, dann die id übergeben, oder die Adresse nennen.' };
    d = o.d || {};
    if (typeof ctx.merkeObjekt === 'function') ctx.merkeObjekt(o.id);
  }
  const adr = adresseAus(a, d);
  const rueckfragen = [];
  if (!adr.plz && !adr.ort) {
    return { ok: false, art: 'bewertung', rueckfragen: [{ feld: 'adresse', warum: 'Ohne Postleitzahl oder Ort finde ich die Gemeinde nicht.' }],
      hinweis: 'Frag den Nutzer nach der Adresse (Straße mit Hausnummer, PLZ, Ort) bzw. nach dem Objekt. Nichts berechnet, nichts verbraucht.' };
  }
  const artRoh = String(a.objektart || d.objart || d.objektart || '').toUpperCase().trim();
  const ang = { objart: ARTEN.indexOf(artRoh) >= 0 ? artRoh : null, wfl: zahl(a.wohnflaeche != null ? a.wohnflaeche : d.wfl), baujahr: parseInt(a.baujahr != null ? a.baujahr : d.baujahr, 10) || null,
    herkunft: o ? 'Objekt in DealPilot, eigene Angaben gehen vor' : 'Angaben aus dem Gespräch' };
  if (!(ang.wfl > 10 && ang.wfl < 20000)) ang.wfl = null;
  if (!(ang.baujahr > 1700 && ang.baujahr <= new Date().getFullYear() + 3)) ang.baujahr = null;

  const [ag, geo] = await Promise.all([
    D.ags({ plz: adr.plz || undefined, ort: adr.ort || undefined }, o && !a.plz && !a.adresse ? d : null).catch(() => null),
    (adr.str && (adr.plz || adr.ort)) ? D.mbJson('/geocode', { address: adr.text }).catch(() => null) : Promise.resolve(null)
  ]);
  if (!ag) return { ok: false, art: 'bewertung', gilt_fuer: adr.text, rueckfragen: [{ feld: 'plz', warum: 'Zu dieser Angabe finde ich keine Gemeinde.' }],
    hinweis: 'Zu dieser Angabe finde ich keine Gemeinde. Bitte PLZ und Ort nennen. Nichts berechnet, nichts verbraucht.' };

  const werte = Object.assign({}, d);
  const setz = (f, v) => { if (v != null && String(v).trim() !== '') werte[f] = String(v); };
  setz('baujahr', ang.baujahr); setz('wfl', ang.wfl); setz('objart', ang.objart); setz('str', adr.str); setz('hnr', adr.hnr); setz('plz', adr.plz); setz('ort', adr.ort);
  setz('ms_lage', a.lage); setz('ms_ausst', a.ausstattung); setz('ms_merk', Array.isArray(a.merkmale) ? a.merkmale.join(',') : a.merkmale);
  setz('mod_punkte', a.modernisierungspunkte); setz('ds2_zustand', a.zustand);

  const [ort, kauf, miete] = await Promise.all([
    D.mbJson('/schnell/ort', { ags: ag.ags }).catch(() => null),
    kaufTeil(ag.ags, ang.objart, ang.baujahr, ang.wfl).catch(() => ({ gefunden: false, weg: 'Die amtlichen Kaufpreise ließen sich gerade nicht lesen.' })),
    mieteTeil(ctx, werte, ag.ags, ang.wfl, ang.baujahr).catch((e) => ({ gefunden: false, fehler: String((e && e.message) || e).slice(0, 160) }))
  ]);

  const lat = geo && zahl(geo.lat), lon = geo && zahl(geo.lon);
  let karte = null;
  if (lat != null && lon != null) {
    karte = await D.mbBild('/static-map', { lat: String(lat), lon: String(lon), zoom: '15', width: '720', height: '300', style: 'dark-matter-yellow-roads' }).catch(() => null);
    if (karte) ctx.uiMeta = Object.assign({}, ctx.uiMeta || {}, { karte });
  }
  const lage = { gemeinde: (kauf && kauf.gemeinde) || (ort && ort.einwohner && ort.einwohner.gebiet) || adr.ort || null,
    plz: adr.plz || null, ort: adr.ort || null, ags: ag.ags, punkt: lat != null ? { lat: r2(lat * 1000) / 1000, lon: r2(lon * 1000) / 1000 } : null,
    ortsteil: geo && geo.components && geo.components.district || null, karte: !!karte,
    einwohner: ort && ort.einwohner ? { wert: ort.einwohner.wert, jahr: ort.einwohner.jahr, ebene: ort.einwohner.ebene, fuenf_jahre_pct: ort.einwohner.fuenf_jahre_pct } : null,
    mietpreisbremse: ort && ort.mietpreisbremse ? { gilt: !!ort.mietpreisbremse.gilt, bis: datumDe(ort.mietpreisbremse.bis), text: ort.mietpreisbremse.text || null } : null,
    kappungsgrenze: ort && ort.kappung ? { pct: ort.kappung.pct, text: ort.kappung.text || null } : null };
  if (!lage.punkt && adr.str) lage.ohne_karte = 'Die Anschrift ließ sich nicht auf der Karte finden.';
  if (!adr.str) lage.ohne_karte = 'Ohne Straße und Hausnummer gibt es keine Karte.';

  if (!ang.objart) rueckfragen.push({ feld: 'objektart', warum: 'Für die Kaufpreise und die Stufen. Ohne Angabe zeigt DealPilot die Kaufpreise für Eigentumswohnungen.' });
  if (!ang.wfl) rueckfragen.push({ feld: 'wohnflaeche', warum: 'Für die Vergleichsmiete der Wohnung und jede Bewertungsstufe.' });
  if (!ang.baujahr) rueckfragen.push({ feld: 'baujahr', warum: 'Für die Vergleichsmiete der Wohnung, die passende Baujahrsklasse der Kaufpreise und jede Bewertungsstufe.' });
  if (miete && miete.lage_moeglich) rueckfragen.push({ feld: 'lage', warum: 'Der Mietspiegel unterscheidet die Wohnlage (Auswahl unter miete.lage_moeglich).' });
  if (miete && miete.merkmale_moeglich) rueckfragen.push({ feld: 'merkmale', warum: 'Der Mietspiegel kennt Zu- und Abschläge (Auswahl unter miete.merkmale_moeglich).' });

  const stufen = stufenTeil(o, d, adr, ang);
  let berichte = [];
  if (o) { try { const b = await D.berichte(uid, o.id); if (b && b.ok) berichte = (b.berichte || []).slice(-3).reverse().map((x) => ({ report_id: x.report_id, stufe: x.stufe, erstellt: datumDe(x.erstellt), wert: x.wert })); } catch (e) { berichte = []; } }

  return { ok: true, art: 'bewertung', version: 'v7220', objekt_id: o ? o.id : null, objektnummer: o && d.objektnummer || null,
    gilt_fuer: adr.text, angaben: ang, lage, kauf, miete, stufen, vorhandene_berichte: berichte.length ? berichte : undefined,
    rueckfragen, kostet: 'nichts',
    kennzeichnung: 'Orientierung aus amtlichen Daten und dem Mietspiegel, keine Wertermittlung und keine Rechtsberatung.',
    hinweis: 'Zeig die Ansicht und schreib die Zahlen nicht noch einmal als Tabelle. Sag in zwei bis drei Sätzen: Kaufpreise je m² (Spanne, mit Herkunft), '
      + 'Miete je m² (Spanne, Stufe), bei vorhandenem Investor-Ansatz den Satz unter miete.investor.kennzeichnung. Nenne die Bewertungsstufen mit '
      + 'abrufbar bzw. fehlenden Angaben und frag, welche der Nutzer will und welche fehlenden Angaben er nennen kann (rueckfragen). '
      + 'Eine Stufe kostet Kontingent: erst der naechste_schritt (Preisansage), Preis nennen, Ja abwarten, dann naechster_aufruf (Regel 4). '
      + 'Kein Marktwert in Euro aus den Durchschnittspreisen rechnen. Keine Portal- oder Anbieternamen.' };
}

/* ── Markdown für Clients ohne Ansicht ── */
const zelle = (x) => String(x == null ? '' : x).replace(/\|/g, '/').replace(/\n/g, ' ');
const tab = (k, z) => '| ' + k.join(' | ') + ' |\n|' + k.map(() => '---').join('|') + '|\n' + z.map((r) => '| ' + r.map(zelle).join(' | ') + ' |').join('\n');
function art(e) { return e && typeof e === 'object' && e.art === 'bewertung' ? 'bewertung' : null; }
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Keine Bewertung.';
  const L = ['## Bewertung ' + (e.gilt_fuer || '')];
  const l = e.lage || {};
  const lz = [];
  if (l.einwohner) lz.push(['Einwohner', Number(l.einwohner.wert).toLocaleString('de-DE') + ' (' + l.einwohner.jahr + (l.einwohner.ebene === 'kreis' ? ', Kreis' : '') + ')']);
  if (l.mietpreisbremse) lz.push(['Mietpreisbremse', l.mietpreisbremse.gilt ? 'gilt' + (l.mietpreisbremse.bis ? ' bis ' + l.mietpreisbremse.bis : '') : 'gilt nicht']);
  if (l.kappungsgrenze) lz.push(['Kappungsgrenze', l.kappungsgrenze.pct + ' % in 3 Jahren']);
  if (lz.length) L.push(tab(['Lage', ''], lz));
  const k = e.kauf || {};
  if (k.gefunden && k.art === 'durchschnittspreis') {
    L.push('**' + k.titel + '** (' + k.objektart + ', ' + (k.gemeinde || '') + ', Stand ' + (k.stichtag || k.berichtsjahr || '') + '): ' + kaufText(k.spanne_eur_qm.unten) + ' bis ' + kaufText(k.spanne_eur_qm.oben)
      + (k.passend ? ', passende Klasse ' + k.passend.bezeichnung + ': ' + kaufText(k.passend.eur_qm) : ''));
    L.push(tab(['Baujahrsklasse', '€/m²', 'Kauffälle'], k.klassen.map((x) => [x.bezeichnung + (x.passt ? ' (passt)' : ''), kaufText(x.eur_qm), x.anzahl == null ? '' : x.anzahl])));
    L.push('_' + k.kennzeichnung + ' Herkunft: ' + k.herkunft + '._');
  } else if (k.gefunden) {
    L.push('**' + k.titel + ':** ' + (k.spanne_eur_qm ? kaufText(k.spanne_eur_qm.unten) + (k.spanne_eur_qm.oben !== k.spanne_eur_qm.unten ? ' bis ' + kaufText(k.spanne_eur_qm.oben) : '') : '') + ' (' + k.herkunft + ')');
  } else L.push('**Kaufpreise je m²:** ' + (k.weg || 'kein amtlicher Wert') + (k.vergleichsfaktor_fehlt ? ' Für den amtlichen Vergleichsfaktor fehlen: ' + k.vergleichsfaktor_fehlt.join(', ') + '.' : ''));
  const m = e.miete || {};
  if (m.gefunden && m.art === 'wohnung' && m.vergleichsmiete) {
    const v = m.vergleichsmiete;
    L.push('**Ortsübliche Vergleichsmiete** (' + m.stufe_text + '): ' + qmText(v.unten_eur_qm) + ' bis ' + qmText(v.oben_eur_qm) + ', Mitte ' + qmText(v.mittel_eur_qm)
      + (v.eur_monat != null ? ', ' + Number(v.eur_monat).toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' € im Monat' : ''));
    if ((m.aufbau || []).length) L.push(tab(['Aufbau', 'Änderung', '€/m²'], m.aufbau.map((s) => [s.text, s.delta_eur_qm != null ? (s.delta_eur_qm > 0 ? '+' : '') + qmText(s.delta_eur_qm) : '', qmText(s.eur_qm)])));
    if (m.investor) L.push('**Investor-Ansatz:** Bestand bis ' + qmText(m.investor.bestand_oben_eur_qm) + ', Neuvermietung bis ' + qmText(m.investor.neuvermietung_eur_qm) + '. _' + m.investor.kennzeichnung + ' ' + m.investor.recht + '_');
    if (m.einschraenkung) L.push(m.einschraenkung);
  } else if (m.gefunden && m.spanne_ort) {
    L.push('**Ortsübliche Vergleichsmiete** (' + (m.stufe_text || '') + ', ' + m.spanne_ort.gilt_fuer + '): ' + qmText(m.spanne_ort.unten_eur_qm) + ' bis ' + qmText(m.spanne_ort.oben_eur_qm) + ', Median ' + qmText(m.spanne_ort.mittel_eur_qm));
    L.push('_' + m.kennzeichnung + '_');
  } else L.push('**Miete:** ' + (m.fehler || 'kein Wert'));
  L.push(tab(['Stufe', 'abrufbar', 'fehlt', 'nächster Schritt'], (e.stufen || []).map((s) => [s.stufe + ' ' + s.name, s.abrufbar ? 'ja' : 'nein', (s.fehlende_angaben || []).join(', '), s.naechster_schritt ? s.naechster_schritt.werkzeug : ''])));
  if ((e.rueckfragen || []).length) L.push('**Rückfragen:**\n' + e.rueckfragen.map((r) => '- ' + r.feld + ': ' + r.warum).join('\n'));
  L.push('_' + e.kennzeichnung + ' Kostet kein Kontingent._');
  return L.join('\n\n');
}

const ANNOT = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WERKZEUGE = [
  { name: 'wohnung_bewerten', stufe: 'lesen', fn: wohnung_bewerten, titel: 'Wohnung bewerten', annotations: ANNOT,
    beschreibung: 'Bewertung einer Wohnung für eine Adresse (auch NUR mit der Adresse) oder ein eigenes Objekt (id), mit Ansicht, KOSTET NICHTS: Karte der Lage, '
      + 'Mietpreisbremse und Kappungsgrenze, amtliche Kaufpreise je m² Wohnfläche als Spanne (je Baujahrsklasse bzw. Vergleichsfaktor), die ortsübliche '
      + 'Vergleichsmiete als Spanne (unten, Mitte, oben) mit ihrem Aufbau (Tabellenfeld, Zu- und Abschläge, Vergleichsmiete) bis zum Investor-Ansatz '
      + '(oberer Wert, Neuvermietung mit Mietpreisbremse +10 %), dazu die drei Bewertungsstufen (Marktpreisindikation, erweiterte, Wertermittlung) mit '
      + 'abrufbar, fehlenden Angaben und dem nächsten Aufruf. Ohne Baujahr oder Wohnfläche die Mietspanne des Ortes und Rückfragen. Wann nehmen: '
      + '„was kostet eine Wohnung in …“, „welche Miete bekomme ich in …“, „bewerte die Wohnung …“, „was ist hier der m²-Preis“, vor jeder Bewertung, '
      + 'um zu zeigen, welche Stufe mit den Angaben geht. Wann nicht: eine Stufe abrufen (marktbericht_preis bzw. marktpreis_ohne_objekt, kostet), '
      + 'die Vergleichsmiete im Detail mit Mietspiegelauswahl (mietspiegel), einen vorhandenen Bericht zeigen (marktbericht_anzeigen).',
    parameter: { type: 'object', properties: {
      id: { type: 'string', description: 'Objekt-UUID aus objekte_liste, nimmt Adresse und Angaben des Objekts (Argumente gehen vor)' },
      adresse: { type: 'string', maxLength: 160, description: 'ganze Anschrift in einem Satz, z. B. Musterstraße 1, 12345 Musterstadt' },
      strasse: { type: 'string', maxLength: 90, description: 'Straße mit Hausnummer' },
      plz: { type: 'string', maxLength: 5, description: '5-stellige PLZ' },
      ort: { type: 'string', maxLength: 80 },
      objektart: { type: 'string', maxLength: 10, description: 'ETW (Vorgabe für Wohnungen), EFH, ZFH, MFH, DHH, RH, nur wenn genannt' },
      wohnflaeche: { type: 'number', description: 'Wohnfläche in m², nur wenn genannt' },
      baujahr: { type: 'integer', description: 'Baujahr, nur wenn genannt' },
      lage: { type: 'string', maxLength: 40, description: 'Wohnlage laut Mietspiegel (schluessel aus miete.lage_moeglich eines früheren Aufrufs)' },
      ausstattung: { type: 'string', maxLength: 40, description: 'Ausstattung laut Mietspiegel' },
      merkmale: { type: 'array', items: { type: 'string', maxLength: 40 }, maxItems: 20, description: 'Zu-/Abschlagsmerkmale laut Mietspiegel (merkmal aus miete.merkmale_moeglich)' },
      modernisierungspunkte: { type: 'number', description: 'Modernisierungspunkte nach Anlage 2 ImmoWertV (0 bis 20), nur wenn genannt' },
      zustand: { type: 'string', maxLength: 30, description: 'Zustand wie in DealPilot, nur wenn genannt' } },
      additionalProperties: false } }
];
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, WERKZEUGE, registrieren, uiHtml, art, markdown, wohnung_bewerten,
  adresseAus, aufbauAus, kaufTeil, mieteTeil, stufenTeil, _setzeDeps };
