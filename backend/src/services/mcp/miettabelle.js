'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/miettabelle.js — v6060 · Claude-Connector: die Miettabelle der App
 *
 * Marcel 04.12.2026 nach dem Claude-Test mit Am Markt 9 (Kabelsketal): „Was ist mit unserer Tabelle für die Mieten und
 * den amtlichen Mieten?“ Claude rief im Test zehnmal `mietspiegel` (je Baujahr und Größe einmal), weil der Connector die
 * Tabelle der App nicht kannte.
 *
 * Die Tabelle der App: Reiter Miete, Mietspiegel-Zeile, Knopf „Tabelle“ (frontend/js/miete-tabelle.js, MT3/v5660). Sie zeigt
 * die Vergleichsmiete der Wohnung für DIESE Gemeinde als Raster Baujahr (9) × Wohnfläche (7) × Modernisierung (0, 8, 14,
 * 19 Punkte), je Zelle Mittelwert und Spanne. Gerechnet wird nur im mb-Backend: GET /mietspiegel/raster (routes/api.js)
 * ruft je Zelle mietspiegelAntwort(), also dieselbe Rechnung wie /mietspiegel und wie das Werkzeug `mietspiegel`.
 *
 * KEINE ZWEITE RECHNUNG. Aufgerufen über DIESELBE Funktion wie die App-Route (routes/marktbericht.js
 * mietspiegelRasterHolen), mit denselben Merkmalen, die die App über DpPotenzial.msMerkmalQuery() mitschickt (ohne
 * Baujahr, Fläche, Punkte, Zieljahr, Mietsteigerung, Angebotsmiete: die setzt das Raster selbst). Hier wird nur
 * ausgewählt, benannt und als Tabelle gesetzt.
 *
 * Rechte (CLAUDE.md M7/M8): immer nur_frei=1. Gesperrte Gemeinde-Mietspiegel (a, c) liefern im Raster nie Tabellenzellen
 * des Dokuments, dort rechnet die Route die DealPilot-Näherung (mietspiegelAntwort opts.tabelle). Verbands-Mietspiegel (b)
 * nie. Den EINEN Mietspiegelwert einer Wohnung gibt nur das Werkzeug `mietspiegel` aus.
 * ═══════════════════════════════════════════════════════════════════════════ */
const MS = require('./mietspiegel');
function mb() { return require('../../routes/marktbericht'); }

/* Wie miete-tabelle.js query(): diese Größen setzt das Raster selbst */
const RASTER_SETZT = /^(mod_punkte|zieljahr|mietstg|markt_qm|baujahr|wfl|wfl_objekt|ist_qm)$/;
/* Wie miete-tabelle.js KURZ (Grade nach Anlage 2 ImmoWertV, verkürzt) */
const KURZ = { 0: 'nicht modernisiert', 8: 'mittel modernisiert', 14: 'überwiegend modernisiert', 19: 'umfassend modernisiert' };

const _zahl = MS._zahl;
function _dez(v) { return v > 0 ? Number(v).toFixed(2).replace('.', ',') : ''; }
function _naechste(liste, x) {
  if (!(x > 0) || !Array.isArray(liste) || !liste.length) return null;
  let best = null; liste.forEach((v) => { if (best === null || Math.abs(v - x) < Math.abs(best - x)) best = v; }); return best;
}
function _punkteStufe(liste, p) { if (!(p >= 0) || !Array.isArray(liste)) return 0; let s = 0; liste.forEach((v) => { if (p >= v) s = v; }); return s; }

function _quelleText(d) {
  return d.etikett || d.herkunft || (d.quelle === 'naeherung' ? 'DealPilot-Näherung aus amtlichen Mietdaten der Gemeinde' : 'Mietspiegel der Gemeinde');
}
function _stufe(quelle, ca) {
  if (ca || quelle === 'naeherung') return { kennung: 'naeherung_n', text: 'DealPilot-Näherung (Stufe N), kein Mietspiegel, nicht amtlich' };
  if (quelle === 'mietspiegel') return { kennung: 'mietspiegel', text: 'Mietspiegel der Gemeinde (frei nutzbar)' };
  return { kennung: quelle ? String(quelle) : 'kein_wert', text: quelle ? String(quelle) : 'kein Wert' };
}

/* Zeilen des Rasters für eine Modernisierungsstufe, wie miete-tabelle.js tabelleNeu (Neubau nur ohne Punkte gerechnet) */
function zeilenFuer(d, mp) {
  return (d.baujahre || []).map((bj) => {
    const z = (d.zeilen || []).find((x) => x.baujahr === bj && x.punkte === mp) || (d.zeilen || []).find((x) => x.baujahr === bj && x.punkte === 0);
    if (!z) return null;
    const caZeile = (z.werte || []).some((w) => w && w.ca);
    const st = _stufe(d.quelle, caZeile);
    return { baujahr: bj, modernisierung_punkte: z.punkte, neubau: z.punkte !== mp, stufe: st.kennung, stufe_text: st.text,
      werte: (z.werte || []).map((w) => (w && w.mittel > 0
        ? { wohnflaeche_m2: w.wfl, mittel_eur_qm: w.mittel, unten_eur_qm: w.unten || null, oben_eur_qm: w.oben || null, ungefaehr: !!w.ca, einordnung: w.einordnung || null }
        : { wohnflaeche_m2: w ? w.wfl : null, mittel_eur_qm: null, kein_wert: (w && w.hinweis) || 'kein Wert' })) };
  }).filter(Boolean);
}

function _md(e) {
  const L = [];
  L.push('## Miettabelle: ' + (e.gemeinde || e.anfrage.ags));
  L.push('');
  L.push('Vergleichsmiete der Wohnung in €/m² Wohnfläche (Nettokaltmiete), Mittelwert und darunter die Spanne. '
    + 'Modernisierung: ' + e.modernisierung.text + ' (' + e.modernisierung.punkte + ' Punkte nach Anlage 2 ImmoWertV).');
  L.push('');
  const fl = e.flaechen || [];
  L.push('| Baujahr | ' + fl.map((f) => f + ' m²' + (f === e.markiert.wohnflaeche_m2 ? ' ◆' : '')).join(' | ') + ' | Stufe |');
  L.push('|---|' + fl.map(() => '---:').join('|') + '|---|');
  e.tabelle.forEach((z) => {
    const obj = z.baujahr === e.markiert.baujahr;
    L.push('| ' + (obj ? '**' + z.baujahr + '** ◆' : String(z.baujahr)) + (z.neubau ? ' (Neubau)' : '') + ' | '
      + z.werte.map((w) => {
        if (!(w.mittel_eur_qm > 0)) return 'kein Wert';
        const t = (w.ungefaehr ? 'ca. ' : '') + _dez(w.mittel_eur_qm) + (w.unten_eur_qm > 0 && w.oben_eur_qm > 0 ? ' (' + _dez(w.unten_eur_qm) + ' bis ' + _dez(w.oben_eur_qm) + ')' : '');
        return obj && w.wohnflaeche_m2 === e.markiert.wohnflaeche_m2 ? '**' + t + '**' : t;
      }).join(' | ') + ' | ' + (z.stufe === 'naeherung_n' ? 'Näherung N' : 'Mietspiegel') + ' |');
  });
  L.push('');
  L.push('**Quelle:** ' + e.quelle_text + (e.stand ? ', Stand ' + e.stand : '') + '.');
  if (e.markiert.baujahr) L.push('◆ markiert die Zelle, die ' + (e.anfrage.objekt_id ? 'dem Objekt' : 'der Anfrage') + ' am nächsten liegt.');
  if (e.weitere_stufen.length) L.push('Weitere Modernisierungsstufen stehen in den Daten (modernisierung_punkte: ' + e.weitere_stufen.join(', ') + ').');
  L.push('');
  (e.einschraenkungen || []).forEach((t) => L.push('- ' + t));
  return L.join('\n');
}

async function miettabelle(ctx, args) {
  const a = Object.assign({}, args || {});
  const userId = ctx.userId;
  let o = null, d = {};
  if (a.id) {
    o = await MS._objekt(userId, a.id);
    if (!o) return { ok: false, gefunden: false, hinweis: 'Kein eigenes Objekt mit dieser id. Erst objekte_liste aufrufen, dann die id übergeben.' };
    d = o.d;
    if (ctx.merkeObjekt) ctx.merkeObjekt(o.id);
  }
  const werte = Object.assign({}, d);
  const setz = (feld, v) => { if (v != null && String(v).trim() !== '') werte[feld] = String(v); };
  setz('objart', a.objektart); setz('str', a.strasse); setz('hnr', a.hnr); setz('ms_lage', a.lage); setz('ms_ausst', a.ausstattung);
  setz('ms_merk', Array.isArray(a.merkmale) ? a.merkmale.join(',') : a.merkmale);
  setz('standardstufe', a.standardstufe); setz('mikrolage', a.mikrolage); setz('ds2_zustand', a.zustand);
  setz('plz', a.plz); setz('ort', a.ort);

  const ag = await MS._ags({ ags: a.ags, plz: werte.plz, ort: werte.ort }, o && !a.plz && !a.ags ? d : null);
  if (!ag) return { ok: false, gefunden: false, hinweis: 'Zu dieser Angabe finde ich keine Gemeinde. Bitte PLZ, Ort oder Gemeindeschlüssel nennen.', anfrage: { plz: werte.plz || null, ort: werte.ort || null } };

  /* dieselben Merkmale wie die App (msMerkmalQuery), ohne die Größen, die das Raster setzt */
  const qo = { ags: ag.ags };
  MS._merkmalPaare(werte).filter(([k]) => !RASTER_SETZT.test(k)).forEach(([k, v]) => { qo[k] = v; });
  const r = await mb().mietspiegelRasterHolen(userId, qo, { nurFrei: true });
  if (!r || r.status !== 200 || !r.data || r.data.error || !Array.isArray(r.data.zeilen)) {
    return { ok: false, fehler: (r && r.data && (r.data.error || r.data.message)) || 'Die Tabelle ließ sich gerade nicht rechnen.', anfrage: { ags: ag.ags } };
  }
  const D = r.data;

  /* Kopf des Mietspiegels (Art, Rechte) aus derselben Route wie das Werkzeug mietspiegel: nur das Verzeichnis, kein Wert */
  let kopf = null;
  try { const k = await mb().mietspiegelHolen(userId, { ags: ag.ags }, { nurFrei: true }); if (k && k.status === 200 && k.data && !k.data.error) kopf = MS._mietspiegelKopf(k.data); } catch (e) { kopf = null; }

  const punkte = Array.isArray(D.punkte) && D.punkte.length ? D.punkte : [0];
  const mpWunsch = _zahl(a.modernisierung_punkte);
  const mpObj = _zahl(werte.mod_punkte);
  const mp = _punkteStufe(punkte, mpWunsch != null ? mpWunsch : (mpObj != null ? mpObj : 0));
  const bjMark = _naechste(D.baujahre, _zahl(a.baujahr) || _zahl(werte.baujahr));
  const flMark = _naechste(D.flaechen, _zahl(a.wohnflaeche) || _zahl(werte.wfl));

  const ein = [];
  if (kopf && kopf.werte_in_dealpilot === 'nur_einzelwert') ein.push('Der Mietspiegel dieser Stadt steht unter Rechtevorbehalt. Die Tabelle zeigt deshalb die DealPilot-Näherung, keine Werte des Mietspiegels. Den Mietspiegelwert für eine bestimmte Wohnung gibt das Werkzeug mietspiegel aus.');
  if (kopf && kopf.werte_in_dealpilot === 'nicht_ausgebbar') ein.push('Der Mietspiegel ist ein Verbands-Mietspiegel mit Rechtevorbehalt. DealPilot gibt seine Werte nicht aus, die Tabelle zeigt die DealPilot-Näherung (Stufe N).');
  if (D.quelle === 'naeherung' && !(kopf && (kopf.werte_in_dealpilot === 'nur_einzelwert' || kopf.werte_in_dealpilot === 'nicht_ausgebbar'))) ein.push('Für diese Gemeinde rechnet DealPilot mit der DealPilot-Näherung (Stufe N). Das ist kein Mietspiegelwert und nicht amtlich.');
  ein.push('Lage, Ausstattung und Merkmale wie ' + (o ? 'am Objekt eingetragen' : 'angegeben') + '. Orientierung, keine Rechtsberatung.');

  const erg = {
    ok: true,
    anfrage: { ags: ag.ags, gefunden_ueber: ag.weg, objekt_id: o ? o.id : null, merkmale_der_abfrage: Object.keys(qo).filter((k) => k !== 'ags') },
    gemeinde: D.gemeinde || (kopf && kopf.gemeinde) || null,
    mietspiegel: kopf,
    quelle: D.quelle || null, quelle_text: _quelleText(D), herkunft: D.herkunft || null, genauigkeit: D.genauigkeit || null,
    stand: D.stand ? String(D.stand).replace(/^(\d{4})-(\d{2}).*$/, '$2/$1') : null,
    einheit: '€/m² Wohnfläche, Nettokaltmiete',
    baujahre: D.baujahre, flaechen: D.flaechen, modernisierung_stufen: punkte.map((p) => ({ punkte: p, text: KURZ[p] || (p + ' Punkte') })),
    modernisierung: { punkte: mp, text: KURZ[mp] || (mp + ' Punkte') },
    markiert: { baujahr: bjMark, wohnflaeche_m2: flMark },
    tabelle: zeilenFuer(D, mp),
    alle_stufen: punkte.reduce((acc, p) => { acc[String(p)] = zeilenFuer(D, p); return acc; }, {}),
    weitere_stufen: punkte.filter((p) => p !== mp),
    einschraenkungen: ein,
    rechnung: 'Dieselbe Tabelle wie in der App (Reiter Miete, Knopf Tabelle), gerechnet im mb-Backend mit derselben Rechnung wie die Vergleichsmiete der Wohnung. Keine eigene Rechnung von Claude.',
    hinweis: 'Zeig die Tabelle (Markdown) und nenne Quelle und Stufe. Ist stufe naeherung_n, sag ausdrücklich, dass es kein Mietspiegelwert ist. '
      + 'Für EINE bestimmte Wohnung mit Spanne, Einordnung und möglicher Miete nimm mietspiegel. Keine Websuche, keine eigene Schätzung, keine Datenquellen oder Portale nennen.'
  };
  erg._darstellung = { markdown: _md(erg) };
  return erg;
}

const WERKZEUGE = [
  { name: 'miettabelle', stufe: 'lesen', fn: miettabelle, titel: 'Miettabelle (Vergleichsmiete nach Baujahr und Größe)',
    beschreibung: 'MIETTABELLE aus DealPilot: die Vergleichsmiete der Wohnung für eine Gemeinde (ort, plz oder ags) oder ein eigenes Objekt (id) '
      + 'als ganze Tabelle, neun Baujahre mal sieben Wohnflächen, je Zelle Mittelwert und Spanne in €/m², für vier Modernisierungsstufen. '
      + 'Genau die Tabelle aus dem Reiter Miete der App (Knopf Tabelle). Quelle je Zeile: Mietspiegel der Gemeinde oder DealPilot-Näherung (Stufe N). '
      + 'EIN Aufruf statt vieler mietspiegel-Aufrufe für verschiedene Baujahre oder Größen. Kostet nichts.',
    parameter: { type: 'object', properties: {
      id: { type: 'string', description: 'Objekt-UUID aus objekte_liste: nimmt Gemeinde, Merkmale und markiert die Zelle des Objekts' },
      ort: { type: 'string', description: 'Gemeinde wörtlich aus der Frage, z. B. Bielefeld' },
      plz: { type: 'string', description: '5-stellige PLZ' },
      ags: { type: 'string', description: '8-stelliger Gemeindeschlüssel, nur wenn bekannt' },
      wohnflaeche: { type: 'number', description: 'Wohnfläche in m², nur zum Markieren der nächsten Spalte' },
      baujahr: { type: 'integer', description: 'Baujahr, nur zum Markieren der nächsten Zeile' },
      modernisierung_punkte: { type: 'number', description: 'Modernisierungspunkte nach Anlage 2 ImmoWertV (0 bis 20), wählt die Stufe der Markdown-Tabelle (0, 8, 14, 19). Ohne Angabe die des Objekts bzw. 0' },
      objektart: { type: 'string', description: 'ETW, EFH, ZFH, MFH, DHH, RH' },
      strasse: { type: 'string', description: 'Straße (für die Lage laut Mietspiegel, wo die Stadt ein Lage-Verzeichnis hat)' },
      hnr: { type: 'string', description: 'Hausnummer' },
      lage: { type: 'string', description: 'Wohnlage laut Mietspiegel (schluessel aus mietspiegel auswahl.lage)' },
      ausstattung: { type: 'string', description: 'Ausstattung laut Mietspiegel (schluessel aus mietspiegel auswahl.ausstattung)' },
      merkmale: { type: 'array', items: { type: 'string' }, description: 'Zu-/Abschlagsmerkmale laut Mietspiegel' },
      standardstufe: { type: 'number', description: 'Standardstufe 1 bis 5' },
      mikrolage: { type: 'string', description: 'Mikrolage wie in DealPilot (z. B. gut, mittel, einfach)' },
      zustand: { type: 'string', description: 'Zustand wie in DealPilot (z. B. gut, normal, sanierungsbedürftig)' } },
      additionalProperties: false } }
];

module.exports = { WERKZEUGE, miettabelle, zeilenFuer, _md, RASTER_SETZT };
