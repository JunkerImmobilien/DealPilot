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
  marktAngaben: (werte, ags, angebot) => MS()._marktAngaben(werte, ags, angebot),   /* v7400 */
  merkmalPaare: (w) => MS()._merkmalPaare(w),
  wohnung: (s, wfl) => MS()._wohnung(s, wfl),
  kopf: (s) => MS()._mietspiegelKopf(s),
  fehlendeAngaben: (d, s) => require('../telegramMarktService').fehlendeAngaben(d, s),
  stufenNamen: () => require('../telegramMarktService').STUFEN,
  freiAus: (a) => require('../agentWerkzeuge')._freiAus(a),
  berichte: (uid, id) => require('../telegramMarktService').berichte(uid, id),
  hochrechnung: () => require('./strategie').HOCHRECHNUNG,
  /* v7230 · Quick-Check wie die App (mcp/quickcheck.js, js/qc-auswertung.js), nur Aufruf, keine zweite Rechnung */
  qcPflicht: (q) => require('./quickcheck').pflichtPruefen(q),
  quickcheck: (ctx, q) => require('./quickcheck').quickcheck_auswertung(ctx, q),
  /* v7280 · Hausbild (Objektfoto, Foto aus den Unterlagen, Exposé) und Angebotsmiete kostenlos */
  hausbildObjekt: (uid, id, d) => require('./hausbild').fuerObjekt(uid, id, d),
  hausbildVorgang: (uid, v) => require('./hausbild').fuerVorgang(uid, v)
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
/* Durchgereichte Texte (Stufennamen, Verordnungen) ohne Gedankenstrich und Semikolon, wie jeder Kundentext */
function sauber(t) { return t == null ? t : String(t).replace(/\s*[—–]\s*/g, ', ').replace(/\s*;\s*/g, ', '); }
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
    schritte.push({ art: 'investor', text: 'Neuvermietung' + (z.bremse_gilt ? ' mit Mietpreisbremse (Oberwert +10 %)' : (fk ? ' ohne Mietpreisbremse (Oberwert × ' + String(fk).replace('.', ',') + ')' : '')),
      delta_eur_qm: r2(zahl(z.neu_max_qm) - vor), eur_qm: zahl(z.neu_max_qm) });
  }
  return schritte;
}

/* v7400 · angebotP: ohne Objekt die gemessene Angebotsmiete am Ort (dieselbe wie in der Vergleichstabelle) mit den Einwohnern der Gemeinde.
   v7410: Die Neuvermietung rechnet mit dem Maximum (Oberwert × Faktor), der Marktdurchschnitt steht mit Spanne als Einordnung daneben. */
async function mieteTeil(ctx, werte, ags, wfl, bj, angebotP) {
  if (wfl > 0 && bj > 1000) {
    const fo = await D.faktorOhne(ctx.userId).catch(() => null);
    const angebot = angebotP ? await Promise.resolve(angebotP).catch(() => null) : null;
    const q = D.routeAnfrage(werte, { ags, wfl, ganz: true, faktor_ohne: fo, angebot: angebot });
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
        /* v7410 · Maximum = Oberwert × Faktor (mit Bremse + 10 %), Schnitt und Spanne aus der genauesten Quelle, Angebote nachrangig, nur als Einordnung */
        neuvermietung_grundlage: pm.mietpreisbremse_gilt === false ? Math.round((pm.faktor_neuvermietung || 1.2) * 100) + ' % des Oberwerts' : 'Oberwert plus 10 % (Mietpreisbremse)',
        neuvermietung_satz: 'Neuvermietung: ' + qmText(pm.neuvermietung_max_eur_qm) + ' (' + (pm.mietpreisbremse_gilt === false ? Math.round((pm.faktor_neuvermietung || 1.2) * 100) + ' % des Oberwerts' : 'Oberwert plus 10 %, Mietpreisbremse') + ').',
        neuvermietung: pm.neuvermietung ? { max_qm: pm.neuvermietung_max_eur_qm, schnitt_qm: pm.neuvermietung.schnitt_qm, spanne: pm.neuvermietung.spanne, herkunft: pm.neuvermietung.herkunft,
          angebote: pm.neuvermietung.angebote || null, einordnung: pm.neuvermietung.einordnung, angebote_satz: pm.neuvermietung.angebote_satz || null } : { max_qm: pm.neuvermietung_max_eur_qm },
        marktdurchschnitt: D.marktAngaben(werte, ags, angebot),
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
    herkunft: t.herkunft ? sauber(String(t.herkunft).split(/, S\. \d/)[0]) : null, stand: t.stand || null, genauigkeit: t.genauigkeit || null,   /* ohne Seite und Zelle eines einzelnen Feldes */
    fehlt: [].concat(bj > 1000 ? [] : ['Baujahr'], wfl > 0 ? [] : ['Wohnfläche']),
    kennzeichnung: 'Spanne der ortsüblichen Vergleichsmiete je nach ' + (bj > 1000 ? 'Größe' : (wfl > 0 ? 'Baujahr' : 'Baujahr und Größe')) + '. Mit Baujahr und Wohnfläche nennt DealPilot die Vergleichsmiete der Wohnung, ihren Aufbau und den Investor-Ansatz.' };
}

/* ── v7230 · Quick-Check aus den Eckdaten (dieselbe Funktion wie quickcheck_auswertung), mit Wunschmiete ein zweiter Lauf ── */
const QC_ZUSTAND = ['gut', 'normal', 'stark_sanierungsbeduerftig', 'keine_angabe'];
function qcArgsAus(a, adr, ang, o) {
  const q = { kaufpreis: zahl(a.kaufpreis), nettokaltmiete_monat: zahl(a.nettokaltmiete_monat), wohnflaeche: ang.wfl, plz: adr.plz || null, ort: adr.ort || null,
    strasse: adr.str || null, hausnummer: adr.hnr || null, objektart: ang.objart || null, baujahr: ang.baujahr || null,
    hausgeld_monat: zahl(a.hausgeld_monat), nicht_umlagefaehig_prozent: zahl(a.nicht_umlagefaehig_prozent), nicht_umlagefaehig_jahr: zahl(a.nicht_umlagefaehig_jahr),
    lageklasse: ['A', 'B', 'C'].indexOf(String(a.lageklasse || '').toUpperCase()) >= 0 ? String(a.lageklasse).toUpperCase() : null,
    zustand: QC_ZUSTAND.indexOf(String(a.zustand || '')) >= 0 ? String(a.zustand) : null,
    eigenkapital: zahl(a.eigenkapital), zins: zahl(a.zins), cashflow_ziel_monat: zahl(a.cashflow_ziel_monat), objekt_id: o ? o.id : null };
  Object.keys(q).forEach((k) => { if (q[k] == null || q[k] === '') delete q[k]; });
  return q;
}
function qcKurz(r) {
  const e = r.ersteinschaetzung || {}, k = r.kennzahlen || {};
  return { score: e.score, stufe: e.stufe ? e.stufe.versal || e.stufe.wort || null : null, ampel: e.ampel || null, ueberschrift: e.ueberschrift || null,
    zielkaufpreis: r.zielkaufpreis || null, kaufpreis_fuer_cashflow: r.kaufpreis_fuer_cashflow || null, mietpotenzial: r.mietpotenzial || null,
    kennzahlen: { kaufpreis: k.kaufpreis, cashflow_monat: k.cashflow_monat, bruttorendite_pct: k.bruttorendite_pct, nettorendite_pct: k.nettorendite_pct, dscr: k.dscr },
    dafuer: (r.dafuer || []).slice(0, 4), dagegen: (r.dagegen || []).slice(0, 4) };
}
async function quickcheckTeil(ctx, q, wunschQm) {
  const fehlt = D.qcPflicht(q) || [];
  const weiter = { werkzeug: 'quickcheck_auswertung', argumente: q, zweck: 'die ganze Quick-Check-Ansicht wie in der App (Annahmen ändern, Als Objekt übernehmen)' };
  if (fehlt.length) return { gerechnet: false, kostenlos: true, fehlt: fehlt.map((f) => ({ feld: f.feld, frage: f.frage })), naechster_schritt: weiter,
    hinweis: 'Für den Quick-Check fehlen Angaben. Den Nutzer fragen, nie schätzen.' };
  const r = await D.quickcheck(ctx, q);
  if (!r || r.ok === false) return { gerechnet: false, kostenlos: true, hinweis: (r && r.hinweis) || 'Der Quick-Check ließ sich gerade nicht rechnen.', naechster_schritt: weiter };
  const aus = Object.assign({ gerechnet: true, kostenlos: true, weg: 'derselbe Quick-Check wie in der App (quickcheck_auswertung)', eingaben: q }, qcKurz(r), { naechster_schritt: weiter });
  if (wunschQm > 0 && q.wohnflaeche > 0) {
    const nkm = Math.round(wunschQm * q.wohnflaeche * 100) / 100;
    const q2 = Object.assign({}, q, { nettokaltmiete_monat: nkm });
    const r2 = await D.quickcheck(ctx, q2);
    if (r2 && r2.ok !== false) aus.mit_wunschmiete = Object.assign({ miete_qm: wunschQm, nettokaltmiete_monat: nkm,
      text: 'Derselbe Quick-Check mit ' + qmText(wunschQm) + ' (' + Number(nkm).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' € im Monat), sonst unverändert.' }, qcKurz(r2));
  }
  return aus;
}

/* ── v7230 · Mietvergleich: ortsübliche Vergleichsmiete, Zensus, Marktdurchschnitt, Investor-Ansatz, Wunschmiete eingeordnet ── */
function wunschEinordnen(w, m, lage) {
  const v = m.vergleichsmiete || null, so = m.spanne_ort || null, inv = m.investor || null;
  const unten = v ? v.unten_eur_qm : so && so.unten_eur_qm, mitte = v ? v.mittel_eur_qm : so && so.mittel_eur_qm, oben = v ? v.oben_eur_qm : so && so.oben_eur_qm;
  if (!(w > 0) || !(mitte > 0)) return null;
  const bremse = lage && lage.mietpreisbremse ? lage.mietpreisbremse.gilt : null;
  const neu = inv && inv.neuvermietung_eur_qm;
  let stufe, text;
  if (unten > 0 && w <= unten) { stufe = 'einfach'; text = 'Liegt am unteren Rand der Vergleichsmiete. Erreichbar auch bei einfacher Ausstattung und Zustand.'; }
  else if (w <= mitte) { stufe = 'normal'; text = 'Liegt bis zur Mitte der Vergleichsmiete. Bei normalem Zustand im Bestand erreichbar, Mieterhöhungen nur in den Schritten der Kappungsgrenze.'; }
  else if (oben > 0 && w <= oben) { stufe = 'gut'; text = 'Liegt im oberen Teil der Spanne. Nur bei guter Ausstattung, Lage und gutem Zustand, im Bestand nur mit Begründung der Merkmale.'; }
  else if (bremse === true && neu > 0 && w <= neu) { stufe = 'neuvermietung'; text = 'Liegt über der Spanne. Nur bei Neuvermietung erreichbar, die Mietpreisbremse erlaubt höchstens die Vergleichsmiete plus 10 %.'; }
  else if (bremse === true) { stufe = 'ueber_grenze'; text = 'Liegt über dem, was die Mietpreisbremse bei Neuvermietung erlaubt. Möglich nur mit Ausnahme, etwa höhere Vormiete, Neubau oder umfassende Modernisierung.'; }
  /* v7400 · statt „Grenze rund 120 %“ der Satz, mit dem DealPilot bei Neuvermietung rechnet (v7410: Oberwert × Faktor) */
  else if (neu > 0 && w <= neu + 0.004) { stufe = 'markt'; text = 'Liegt über der Spanne. Ohne Mietpreisbremse bei Neuvermietung frei vereinbar. DealPilot rechnet bei Neuvermietung mit bis zu ' + qmText(neu) + (inv && inv.neuvermietung_grundlage ? ' (' + inv.neuvermietung_grundlage + ')' : '') + '.'; }
  else { stufe = 'markt'; text = 'Liegt über der Spanne. Ohne Mietpreisbremse bei Neuvermietung frei vereinbar' + (neu > 0 ? ', liegt aber über dem, womit DealPilot bei Neuvermietung rechnet (' + qmText(neu) + (inv && inv.neuvermietung_grundlage ? ', ' + inv.neuvermietung_grundlage : '') + ')' : '') + '.'; }
  return { miete_qm: w, stufe, text, vergleich: { unten_eur_qm: unten, mittel_eur_qm: mitte, oben_eur_qm: oben, neuvermietung_eur_qm: neu || null }, recht: 'Orientierung, keine Rechtsberatung.' };
}
function mietvergleichAus(m, zensus, wfl, wunsch, lage, angebot, nurOrt) {
  const zeilen = [];
  const z = (art, titel, qm, stufe) => { if (qm > 0) zeilen.push({ art, titel, eur_qm: r2(qm), eur_monat: wfl > 0 ? r2(qm * wfl) : null, stufe: stufe || null }); };
  const v = m && m.vergleichsmiete, so = m && m.spanne_ort, inv = m && m.investor;
  const st = (m && m.stufe_text) || null;
  if (v) { z('vergleich', 'Ortsübliche Vergleichsmiete, unten', v.unten_eur_qm, st); z('vergleich', 'Ortsübliche Vergleichsmiete, Mitte', v.mittel_eur_qm, st); z('vergleich', 'Ortsübliche Vergleichsmiete, oben', v.oben_eur_qm, st); }
  else if (so) { z('vergleich', 'Vergleichsmiete am Ort, unten', so.unten_eur_qm, st); z('vergleich', 'Vergleichsmiete am Ort, Median', so.mittel_eur_qm, st); z('vergleich', 'Vergleichsmiete am Ort, oben', so.oben_eur_qm, st); }
  if (zensus && zensus.available && zensus.qm > 0) z('zensus', 'Bestandsmiete laut Zensus 2022, fortgeschrieben', zensus.qm, zensus.etikett || 'amtliche Statistik');
  /* v7280 · Angebotsmieten kostenlos, ohne Quellenname: „aktueller Marktdurchschnitt“ */
  const ag = angebot && angebot.verfuegbar && zahl(angebot.median_eur_qm) > 0 ? angebot : null;
  if (ag) {
    const km = zahl(ag.umkreis_m) > 0 ? String(r2(ag.umkreis_m / 1000)).replace('.', ',') + ' km' : null;
    const sp = zahl(ag.q25_eur_qm) > 0 && zahl(ag.q75_eur_qm) > 0 ? 'Mittlere Hälfte ' + String(r2(ag.q25_eur_qm)).replace('.', ',') + ' bis ' + String(r2(ag.q75_eur_qm)).replace('.', ',') + ' €/m²' : null;
    zeilen.push({ art: 'markt', titel: 'Aktueller Marktdurchschnitt (Angebotsmieten)', eur_qm: r2(ag.median_eur_qm), eur_monat: wfl > 0 ? r2(ag.median_eur_qm * wfl) : null,
      stufe: 'aktueller Marktdurchschnitt', spanne: sp ? { unten_eur_qm: r2(ag.q25_eur_qm), oben_eur_qm: r2(ag.q75_eur_qm) } : null,
      hinweis: ['Median aus ' + (ag.anzahl || 'mehreren') + ' Angeboten' + (km ? ' im Umkreis von ' + km : '') + (nurOrt ? ' um die Ortsmitte' : ''), sp,
        'Angebotsmieten sind Wunschmieten bei Neuvermietung und liegen meist über den Bestandsmieten. Kostenlos, ohne Kontingent'].filter(Boolean).join('. ') + '.' });
  } else {
    zeilen.push({ art: 'markt', titel: 'Aktueller Marktdurchschnitt (Angebotsmieten)', eur_qm: null, eur_monat: null, stufe: null,
      hinweis: angebot === null && !nurOrt && !(lage && lage.punkt) ? 'Ohne Anschrift oder Ort lässt sich der Marktdurchschnitt nicht messen.' : 'Für diese Lage und Wohnung gibt es gerade zu wenige Angebote für einen belastbaren Durchschnitt.' });
  }
  if (inv) { z('investor', 'Investor-Ansatz Bestand (oberer Wert)', inv.bestand_oben_eur_qm, 'DealPilot-Hochrechnung'); z('investor', 'Investor-Ansatz Neuvermietung', inv.neuvermietung_eur_qm, 'DealPilot-Hochrechnung'); }
  if (wunsch > 0) z('wunsch', 'Deine Miete', wunsch, 'eigene Angabe');
  const recht = [];
  if (lage && lage.mietpreisbremse) recht.push(lage.mietpreisbremse.gilt ? 'Mietpreisbremse gilt' + (lage.mietpreisbremse.bis ? ' bis ' + lage.mietpreisbremse.bis : '') + ': bei Neuvermietung höchstens Vergleichsmiete plus 10 %.' : 'Keine Mietpreisbremse: bei Neuvermietung frei vereinbar.');
  if (lage && lage.kappungsgrenze) recht.push('Kappungsgrenze ' + lage.kappungsgrenze.pct + ' % in drei Jahren für Mieterhöhungen im Bestand.');
  return { zeilen, recht, wunsch: wunschEinordnen(wunsch, m || {}, lage) };
}
const LAGE_TITEL = { makrolage: 'Makrolage', ds2_bevoelkerung: 'Bevölkerung', ds2_mietausfall: 'Leerstand' };
function lageMessungAus(lm) {
  const f = (lm && lm.felder) || {};
  const l = Object.keys(LAGE_TITEL).filter((k) => f[k]).map((k) => ({ feld: k, titel: LAGE_TITEL[k], wert: f[k].wert, einheit: f[k].einheit, wort: f[k].wort || null, ton: f[k].ton || null,
    stand: f[k].stand ? String(typeof f[k].stand === 'object' ? Object.values(f[k].stand).filter(Boolean)[0] || '' : f[k].stand) : null, ebene: f[k].ebene || null, zusatz: f[k].zusatz || null }));
  return { gemessen: l, mikrolage: 'Die Mikrolage (Wege, Versorgung, Umfeld an der Adresse) misst der Marktbericht ab Stufe 1.' };
}

/* ── Stufen 1 bis 3: was geht, was fehlt, welcher Aufruf als nächstes (abgerufen wird hier nie) ── */
function stufenTeil(o, d, adr, ang, a) {
  a = a || {};
  const N = D.stufenNamen() || {};
  const out = [];
  for (const s of [1, 2, 3]) {
    const st = N[s] || {};
    const e = { stufe: s, name: sauber(st.name || ('Stufe ' + s)), was: sauber(st.was || null), kostet_kontingent: true };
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
      /* v7250 · im Gespräch genannte Werte (Kaufpreis, Miete) gelten nicht als fehlend: sie gehen beim Anlegen mit */
      const kp = zahl(a.kaufpreis), nkm = zahl(a.nettokaltmiete_monat);
      const kpF = kp > 0 ? String(Math.round(kp)) : '', nkmF = nkm > 0 ? String(nkm).replace('.', ',') : '';
      const pseudo = { objart: ang.objart || '', wfl: ang.wfl || '', baujahr: ang.baujahr || '', plz: adr.plz, ort: adr.ort, str: adr.str, hnr: adr.hnr, kp: kpF, nkm: nkmF };
      const f = (D.fehlendeAngaben(pseudo, s) || []).map((x) => x.name || x.id);
      e.abrufbar = false; e.braucht_objekt = true;
      e.fehlende_angaben = ['ein Objekt in DealPilot (Stufe ' + s + ' rechnet mit den Angaben des Objekts)'].concat(f);
      const mit = [ang.objart && 'Objektart', ang.wfl && 'Wohnfläche', ang.baujahr && 'Baujahr', kpF && 'Kaufpreis', nkmF && 'Nettokaltmiete'].filter(Boolean);
      if (mit.length) e.wird_beim_anlegen_uebernommen = mit;
      const felder = { str: adr.str || undefined, hnr: adr.hnr || undefined, plz: adr.plz || undefined, ort: adr.ort || undefined, objart: ang.objart || undefined, wfl: ang.wfl || undefined, baujahr: ang.baujahr || undefined,
        kp: kpF || undefined, nkm: nkmF || undefined };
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

  const zq = { plz: adr.plz }; if (adr.ort) zq.ort = adr.ort; if (ang.baujahr) zq.baujahr = String(ang.baujahr); if (ang.wfl) zq.wfl = String(ang.wfl);
  const lq = { plz: adr.plz }; if (adr.ort) lq.ort = adr.ort;   /* ohne adresse: nur Datenbank, kein kostenpflichtiger Abruf (LageMessungService) */
  /* v7400 · Angebotsmiete VOR der Miete holen: ohne Objekt (bzw. ohne Marktmiete am Objekt) rechnet die Neuvermietung mit ihr (Kern der App) */
  const ortP = D.mbJson('/schnell/ort', { ags: ag.ags }).catch(() => null);
  const lat = geo && zahl(geo.lat), lon = geo && zahl(geo.lon);
  /* v7280 · Angebotsmieten kostenlos (Marcel 10.12.2026: der Connector steht erst ab dem Investor-Plan), nur die Kennzahl */
  let mpunkt = lat != null && lon != null ? { lat, lon } : null;
  if (!mpunkt && (adr.plz || adr.ort)) {
    const g2 = await D.mbJson('/geocode', { address: [adr.plz, adr.ort].filter(Boolean).join(' ') }).catch(() => null);
    if (g2 && zahl(g2.lat) != null && zahl(g2.lon) != null) mpunkt = { lat: zahl(g2.lat), lon: zahl(g2.lon), ort: true };
  }
  const angebotP = mpunkt ? D.mbJson('/markt/angebotsmiete', Object.assign({ lat: String(mpunkt.lat), lon: String(mpunkt.lon), type: (ang.objart || 'ETW').toLowerCase(), ags: ag.ags },
    ang.wfl ? { area: String(ang.wfl) } : {}, ang.baujahr ? { year: String(ang.baujahr) } : {})).catch(() => null) : Promise.resolve(null);
  const mieteAngebotP = o ? null : Promise.all([angebotP, ortP]).then(([an, oz]) => (an && an.verfuegbar && zahl(an.median_eur_qm) > 0
    ? Object.assign({ qm: zahl(an.median_eur_qm) }, an, oz && oz.einwohner && oz.einwohner.ebene === 'gemeinde' && zahl(oz.einwohner.wert) > 0 ? { einwohner: zahl(oz.einwohner.wert) } : {}) : null));
  const [ort, kauf, miete, zensus, lageMess] = await Promise.all([
    ortP,
    kaufTeil(ag.ags, ang.objart, ang.baujahr, ang.wfl).catch(() => ({ gefunden: false, weg: 'Die amtlichen Kaufpreise ließen sich gerade nicht lesen.' })),
    mieteTeil(ctx, werte, ag.ags, ang.wfl, ang.baujahr, mieteAngebotP).catch((e) => ({ gefunden: false, fehler: String((e && e.message) || e).slice(0, 160) })),
    adr.plz ? D.mbJson('/zensus/fortgeschrieben', zq).catch(() => null) : Promise.resolve(null),
    adr.plz ? D.mbJson('/lage/gemessen', lq).catch(() => null) : Promise.resolve(null)
  ]);

  /* v7280 · Marcel 10.12.2026: liegt ein Bild vom Haus vor, zeigt die Ansicht das Hausbild, sonst die Lagekarte */
  let hausbild = null;
  try { hausbild = o ? await D.hausbildObjekt(uid, o.id, d) : null; } catch (e) { hausbild = null; }
  if (!hausbild && a.vorgang) { try { hausbild = await D.hausbildVorgang(uid, a.vorgang); } catch (e) { hausbild = null; } }
  if (hausbild && hausbild.bild) ctx.uiMeta = Object.assign({}, ctx.uiMeta || {}, { hausbild: hausbild.bild });
  let karte = null;
  if (!(hausbild && hausbild.bild) && lat != null && lon != null) {
    karte = await D.mbBild('/static-map', { lat: String(lat), lon: String(lon), zoom: '15', width: '720', height: '300', style: 'dark-matter-yellow-roads' }).catch(() => null);
    if (karte) ctx.uiMeta = Object.assign({}, ctx.uiMeta || {}, { karte });
  }
  const lage = { gemeinde: (kauf && kauf.gemeinde) || (ort && ort.einwohner && ort.einwohner.gebiet) || adr.ort || null,
    plz: adr.plz || null, ort: adr.ort || null, ags: ag.ags, punkt: lat != null ? { lat: r2(lat * 1000) / 1000, lon: r2(lon * 1000) / 1000 } : null,
    ortsteil: geo && geo.components && geo.components.district || null, karte: !!karte,
    hausbild: hausbild && hausbild.bild ? { herkunft: hausbild.herkunft } : null,
    einwohner: ort && ort.einwohner ? { wert: ort.einwohner.wert, jahr: ort.einwohner.jahr, ebene: ort.einwohner.ebene, fuenf_jahre_pct: ort.einwohner.fuenf_jahre_pct } : null,
    mietpreisbremse: ort && ort.mietpreisbremse ? { gilt: !!ort.mietpreisbremse.gilt, bis: datumDe(ort.mietpreisbremse.bis), text: sauber(ort.mietpreisbremse.text || null) } : null,
    kappungsgrenze: ort && ort.kappung ? { pct: ort.kappung.pct, text: sauber(ort.kappung.text || null) } : null };
  if (lage.hausbild) { /* Hausbild statt Karte */ }
  else if (!lage.punkt && adr.str) lage.ohne_karte = 'Die Anschrift ließ sich nicht auf der Karte finden.';
  else if (!adr.str) lage.ohne_karte = 'Ohne Straße und Hausnummer gibt es keine Karte.';

  if (!ang.objart) rueckfragen.push({ feld: 'objektart', warum: 'Für die Kaufpreise und die Stufen. Ohne Angabe zeigt DealPilot die Kaufpreise für Eigentumswohnungen.' });
  if (!ang.wfl) rueckfragen.push({ feld: 'wohnflaeche', warum: 'Für die Vergleichsmiete der Wohnung und jede Bewertungsstufe.' });
  if (!ang.baujahr) rueckfragen.push({ feld: 'baujahr', warum: 'Für die Vergleichsmiete der Wohnung, die passende Baujahrsklasse der Kaufpreise und jede Bewertungsstufe.' });
  if (miete && miete.lage_moeglich) rueckfragen.push({ feld: 'lage', warum: 'Der Mietspiegel unterscheidet die Wohnlage: ' + miete.lage_moeglich.map((x) => x.label).join(', ') + '.' });
  if (miete && miete.merkmale_moeglich) rueckfragen.push({ feld: 'merkmale', warum: 'Der Mietspiegel kennt Zu- und Abschläge, zum Beispiel ' + miete.merkmale_moeglich.slice(0, 5).map((x) => x.label).join(', ') + '.' });

  const stufen = stufenTeil(o, d, adr, ang, a);
  /* v7230 · Mietvergleich mit Wunschmiete und Quick-Check aus den Eckdaten */
  const wunsch = zahl(a.miete_wunsch_qm);
  const angebot = await angebotP;
  const mietvergleich = mietvergleichAus(miete, zensus, ang.wfl, wunsch > 0 && wunsch < 100 ? wunsch : null, lage, angebot, mpunkt && mpunkt.ort);
  lage.messung = lageMessungAus(lageMess);
  const q = qcArgsAus(a, adr, ang, o);
  const qcGewollt = q.kaufpreis > 0 || q.nettokaltmiete_monat > 0 || q.hausgeld_monat > 0;
  const quickcheck = qcGewollt ? await quickcheckTeil(ctx, q, wunsch > 0 && wunsch < 100 ? wunsch : null).catch((e) => { console.error('[wohnung_bewerten] quickcheck', e && e.message); return { gerechnet: false, kostenlos: true, hinweis: 'Der Quick-Check ließ sich gerade nicht rechnen.' }; })
    : { gerechnet: false, kostenlos: true, fehlt: (D.qcPflicht(q) || []).map((f) => ({ feld: f.feld, frage: f.frage })),
      hinweis: 'Mit Kaufpreis, Nettokaltmiete, Hausgeld und nicht umlagefähigem Anteil rechnet DealPilot hier den Quick-Check wie in der App (kostenlos).' };
  let berichte = [];
  if (o) { try { const b = await D.berichte(uid, o.id); if (b && b.ok) berichte = (b.berichte || []).slice(-3).reverse().map((x) => ({ report_id: x.report_id, stufe: x.stufe, erstellt: datumDe(x.erstellt), wert: x.wert })); } catch (e) { berichte = []; } }

  return { ok: true, art: 'bewertung', version: 'v7280', objekt_id: o ? o.id : null, objektnummer: o && d.objektnummer || null,
    gilt_fuer: adr.text, angaben: ang, lage, kauf, miete, mietvergleich, quickcheck, stufen, vorhandene_berichte: berichte.length ? berichte : undefined,
    rueckfragen, kostet: 'nichts',
    kennzeichnung: 'Orientierung aus amtlichen Daten und dem Mietspiegel, keine Wertermittlung und keine Rechtsberatung.',
    hinweis: 'Zeig die Ansicht und schreib die Zahlen nicht noch einmal als Tabelle. Sag in zwei bis drei Sätzen: Kaufpreise je m² (Spanne, mit Herkunft), '
      + 'Miete je m² (Spanne, Stufe), bei vorhandenem Investor-Ansatz den Satz unter miete.investor.kennzeichnung. Nenne die Bewertungsstufen mit '
      + 'abrufbar bzw. fehlenden Angaben und frag, welche der Nutzer will und welche fehlenden Angaben er nennen kann (rueckfragen). '
      + 'Eine Stufe kostet Kontingent: erst der naechste_schritt (Preisansage), Preis nennen, Ja abwarten, dann naechster_aufruf (Regel 4). '
      + 'Kein Marktwert in Euro aus den Durchschnittspreisen rechnen. Keine Portal- oder Anbieternamen. '
      + 'Quick-Check: ist quickcheck.gerechnet, Score, Stufe und Zielkaufpreis wörtlich nennen, sonst nach quickcheck.fehlt fragen. Fragen nach dem Kaufpreis für '
      + 'Cashflow 0 oder einen Zielwert: wohnung_bewerten bzw. quickcheck_auswertung mit cashflow_ziel_monat, Ergebnis unter quickcheck.kaufpreis_fuer_cashflow. '
      + 'Fragen nach dem Mietpotenzial mit einer Wunschmiete: miete_wunsch_qm, Einordnung unter mietvergleich.wunsch, Zielkaufpreis danach unter quickcheck.mit_wunschmiete.' };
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
  if (l.hausbild) lz.push(['Bild', l.hausbild.herkunft + ' (in der Ansicht)']);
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
  const q = e.quickcheck;
  if (q && q.gerechnet) {
    const kz = q.kennzahlen || {};
    L.push('**Quick-Check** (wie in der App): ' + (q.score != null ? q.score + ' ' : '') + (q.stufe || '') + (q.ueberschrift ? ', ' + q.ueberschrift : '')
      + '. Cashflow ' + (kz.cashflow_monat != null ? Math.round(kz.cashflow_monat) + ' € im Monat' : '·') + ', DSCR ' + (kz.dscr != null ? kz.dscr : '·') + '.');
    if (q.zielkaufpreis && (q.zielkaufpreis.karten || []).length) L.push(tab(['Zielkaufpreis', 'Wert'], q.zielkaufpreis.karten.map((c) => [c.titel || c.art, c.wert || c.betrag])));
    if (q.kaufpreis_fuer_cashflow && q.kaufpreis_fuer_cashflow.text) L.push(q.kaufpreis_fuer_cashflow.text);
    if (q.mit_wunschmiete) L.push(q.mit_wunschmiete.text + ' Urteil ' + q.mit_wunschmiete.score + ' ' + (q.mit_wunschmiete.stufe || '') + '.');
  } else if (q && (q.fehlt || []).length) L.push('Quick-Check: es fehlen ' + q.fehlt.map((f) => f.feld).join(', ') + '.');
  const mv = e.mietvergleich;
  if (mv && (mv.zeilen || []).length) {
    L.push(tab(['Miete', '€/m²', '€ im Monat'], mv.zeilen.map((z) => [z.titel, z.eur_qm != null ? z.eur_qm : (z.hinweis || '·'), z.eur_monat != null ? z.eur_monat : ''])));
    if (mv.wunsch) L.push('Deine Miete ' + mv.wunsch.miete_qm + ' €/m²: ' + mv.wunsch.text);
  }
  L.push(tab(['Stufe', 'abrufbar', 'fehlt', 'nächster Schritt'], (e.stufen || []).map((s) => [s.stufe + ' ' + s.name, s.abrufbar ? 'ja' : 'nein', (s.fehlende_angaben || []).join(', ') + ((s.wird_beim_anlegen_uebernommen || []).length ? ' (wird beim Anlegen übernommen: ' + s.wird_beim_anlegen_uebernommen.join(', ') + ')' : ''), s.naechster_schritt ? s.naechster_schritt.werkzeug : ''])));
  if ((e.rueckfragen || []).length) L.push('**Rückfragen:**\n' + e.rueckfragen.map((r) => '- ' + r.feld + ': ' + r.warum).join('\n'));
  L.push('_' + e.kennzeichnung + ' Kostet kein Kontingent._');
  return L.join('\n\n');
}

const ANNOT = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WERKZEUGE = [
  { name: 'wohnung_bewerten', stufe: 'lesen', fn: wohnung_bewerten, titel: 'Wohnung bewerten', annotations: ANNOT,
    beschreibung: 'Bewertung einer Wohnung für eine Adresse (auch NUR mit der Adresse) oder ein eigenes Objekt (id), mit Ansicht, KOSTET NICHTS: Bild vom Haus (Objektfoto, Foto aus den Unterlagen oder dem Exposé) bzw. Karte der Lage, '
      + 'Mietpreisbremse und Kappungsgrenze, amtliche Kaufpreise je m² Wohnfläche als Spanne (je Baujahrsklasse bzw. Vergleichsfaktor), die ortsübliche '
      + 'Vergleichsmiete als Spanne (unten, Mitte, oben) mit ihrem Aufbau (Tabellenfeld, Zu- und Abschläge, Vergleichsmiete) bis zum Investor-Ansatz '
      + '(oberer Wert, Neuvermietung mit Mietpreisbremse +10 %), den aktuellen Marktdurchschnitt der Angebotsmieten (kostenlos), dazu die drei Bewertungsstufen (Marktpreisindikation, erweiterte, Wertermittlung) mit '
      + 'abrufbar, fehlenden Angaben und dem nächsten Aufruf. Ohne Baujahr oder Wohnfläche die Mietspanne des Ortes und Rückfragen. Mit Kaufpreis, '
      + 'Miete und Hausgeld zusätzlich der Quick-Check wie in der App (Score, Stufe, Zielkaufpreis), mit cashflow_ziel_monat der Kaufpreis für diesen '
      + 'Cashflow, mit miete_wunsch_qm die Einordnung dieser Miete (Vergleichsmiete, Zensus, Investor-Ansatz, Bremse, Kappung) und der Zielkaufpreis damit. Wann nehmen: '
      + '„was kostet eine Wohnung in …“, „welche Miete bekomme ich in …“, „bewerte die Wohnung …“, „was ist hier der m²-Preis“, „wie hoch darf der Kaufpreis '
      + 'für Cashflow null sein“, „wie viel Mietpotenzial steckt drin, wenn ich … €/m² bekomme“, vor jeder Bewertung, '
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
      zustand: { type: 'string', maxLength: 30, description: 'Zustand wie in DealPilot bzw. im Quick-Check (gut, normal, stark_sanierungsbeduerftig, keine_angabe), nur wenn genannt' },
      kaufpreis: { type: 'number', description: 'v7230 · Kaufpreis in Euro, nur wenn genannt: mit Miete und Hausgeld rechnet der Quick-Check wie in der App' },
      nettokaltmiete_monat: { type: 'number', description: 'Nettokaltmiete im Monat in Euro (Ist oder erwartet), nur wenn genannt' },
      hausgeld_monat: { type: 'number', description: 'Hausgeld bzw. Bewirtschaftungskosten im Monat in Euro, nur wenn genannt' },
      nicht_umlagefaehig_prozent: { type: 'number', description: 'nicht umlagefähiger Anteil in % vom Hausgeld, nur wenn genannt' },
      nicht_umlagefaehig_jahr: { type: 'number', description: 'alternativ nicht umlagefähige Kosten in Euro im Jahr' },
      eigenkapital: { type: 'number', description: 'Eigenkapital in Euro, nur wenn genannt' },
      zins: { type: 'number', description: 'Sollzins in % p.a., nur wenn genannt' },
      lageklasse: { type: 'string', maxLength: 1, description: 'Lageklasse A, B oder C (Ziel der Bruttorendite aus dem Lageprofil)' },
      cashflow_ziel_monat: { type: 'number', description: 'gewünschter Cashflow vor Steuern im Monat (0 = Cashflow null): DealPilot sucht den passenden Kaufpreis mit der Quick-Check-Rechnung' },
      vorgang: { type: 'string', maxLength: 40, description: 'v7280 · id eines Einlese-Vorgangs aus unterlagen_hochladen: Foto aus den Unterlagen bzw. dem Exposé als Bild vom Haus' },
      miete_wunsch_qm: { type: 'number', description: 'Miete je m², die der Nutzer erzielen will: wird gegen Vergleichsmiete, Bremse und Kappung eingeordnet, der Quick-Check rechnet sie zusätzlich durch' } },
      additionalProperties: false } }
];
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, WERKZEUGE, registrieren, uiHtml, art, markdown, wohnung_bewerten,
  adresseAus, aufbauAus, kaufTeil, mieteTeil, stufenTeil, _setzeDeps };
