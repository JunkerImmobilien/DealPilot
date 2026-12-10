'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/mietspiegel.js — v5960 · Claude-Connector: Mietspiegel und ortsübliche Vergleichsmiete
 *
 * Marcel 03.12.2026: „Ich habe über den MCP-Connector in Claude versucht, den Mietspiegel für Bielefeld abzurufen.
 * Dabei wurde mir kein amtlicher Mietspiegel ausgegeben … Das darf nicht passieren, wenn die Informationen im
 * DealPiloten bereits vorhanden sind.“
 *
 * Ursache (gemessen, Bericht Dateien/MCP/BERICHT-v5960-mietspiegel.md): kein Werkzeug des Connectors rief die
 * Mietspiegel-Route. `marktmiete` (agentWerkzeuge.js → objektWissen.marktmiete) liest nur Register (Miete der
 * Kauffälle), Zensus, Angebote aus Berichten und eigene Objekte. Die Wertedatei werte/05711000.json (Bielefeld,
 * qualifiziert, frei) lag die ganze Zeit im mb-Backend.
 *
 * KEINE ZWEITE RECHNUNG. Gerechnet wird ausschließlich in der Route GET /mietspiegel des mb-Backends
 * (routes/api.js mietspiegelAntwort: Verzeichnis, Wertedatei, M8-Auswahl, Haus-Regel, Lage-Verzeichnis v5910,
 * Näherung Stufe N, Vergleichsmiete der Wohnung, Zielbild-Maximum). Aufgerufen über DIESELBE Funktion wie der
 * Reiter Miete der App (routes/marktbericht.js mietspiegelHolen), mit denselben Parametern, die
 * frontend/js/potenzial.js msWerteFuer/msMerkmalQuery aus dem Objekt bildet. Hier wird nur ausgewählt, benannt
 * und als Text gesetzt. Einzige Zusatzzahl: Miete je Monat = Vergleichsmiete je m² × Wohnfläche der Wohnung.
 *
 * Rechte (CLAUDE.md M7/M8): immer nur_frei=1 (auch auf Staging), denn die Ausgabe an Claude verlässt DealPilot.
 * Damit: freie Mietspiegel mit Tabelle und Rechenweg; gesperrte Gemeinde-Mietspiegel (Gruppen a, c) nur der EINE
 * Wert der Anfrage, keine Zu-/Abschlagsbeträge, keine Tabelle; Verbands-Mietspiegel (Gruppe b) nie, dort rechnet
 * die Route die DealPilot-Näherung. Keine Portal- oder Datenquellennamen.
 * ═══════════════════════════════════════════════════════════════════════════ */
function query(sql, p) { return require('../../db/pool').query(sql, p); }   /* spät geladen: tools/mcp-mietspiegel-pruefen.mjs prüft ohne DB */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function mb() { return require('../../routes/marktbericht'); }

function _zahl(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function _r2(x) { return Math.round(x * 100) / 100; }
function _eur(x) { return x == null ? '' : Number(x).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function _datum(s) {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(String(s || ''));
  if (!m) return s || null;
  return m[3] ? m[3] + '.' + m[2] + '.' + m[1] : (m[2] ? m[2] + '/' + m[1] : m[1]);
}
function _json(v) { if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } } return v || null; }

/* ── Parameter wie die App: v6510d · NICHT mehr hier abgeschrieben, sondern aus dem gespiegelten Kern
      (frontend/js/mietpotenzial-kern.js msMerkmalPaare, msFlaechePaare, msEinheitenZahl), den auch potenzial.js
      msMerkmalQuery/msWerteFuer ruft. Bis v6510 stand die Liste hier als Kopie, und mcp/mieterhoehung.js fragte die Route
      ganz ohne sie (Rückfrage 654,00 € gegen Brief 604,80 €, 2026-032 Wohnung 1). ── */
function _Km(K) { return K || require('../rechenkerne').qcKerne().DpMietpotenzial; }
function _merkmalPaare(werte, K) { return _Km(K).msMerkmalPaare(werte || {}); }
/** v6510d · Die Abfrage der Route für EINE Wohnung bzw. das ganze Objekt, wie potenzial.js msWerteFuer:
 *  o = { ags, wfl (Wohnungs- bzw. Objektfläche), ganz (keine Einheiten erfasst), einheiten_erfasst, faktor_ohne } → [[name, wert]] */
function routeAnfrage(werte, o, K) {
  const Km = _Km(K);
  werte = werte || {}; o = o || {};
  const q = [['ags', String(o.ags)]];
  const bj = parseInt(werte.baujahr, 10);
  if (bj > 1000) q.push(['baujahr', String(bj)]);
  if (Number(o.wfl) > 0) Km.msFlaechePaare({ fl: Number(o.wfl), ganz: !!o.ganz, einheiten_objekt: _zahl(werte.einheiten) || 0, einheiten_erfasst: o.einheiten_erfasst || 0 }).forEach((x) => q.push(x));
  Km.msMerkmalPaare(werte).forEach((x) => q.push(x));
  if (o.faktor_ohne && Math.abs(Number(o.faktor_ohne) - 1.2) >= 0.001) q.push(['faktor_ohne', String(o.faktor_ohne)]);   /* = DpMieteRegel.query() */
  const mq = o.markt_qm === false ? null : _marktQm(werte, o.ags, Km, o.angebot);   /* v7375 · = potenzial.js msMarktQuery · v7400 angebot ohne Objekt */
  if (mq > 0) {
    q.push(['markt_qm', String(mq)]);
    /* v7410 · Spanne, Zahl und Umkreis der Angebote (nur wenn der Schnitt aus den Angeboten am Ort kommt, nie neben einer
       Marktmiete am Objekt). Nur Einordnung unter dem Maximum, keine Quellennamen. */
    const A = o.angebot, eigen = _zahl(werte && werte.ds2_marktmiete) > 0;
    if (A && !eigen) {
      if (_zahl(A.q25_eur_qm) > 0 && _zahl(A.q75_eur_qm) > 0) { q.push(['markt_von', String(_r2(_zahl(A.q25_eur_qm)))]); q.push(['markt_bis', String(_r2(_zahl(A.q75_eur_qm)))]); }
      if (_zahl(A.anzahl) > 0) q.push(['markt_anzahl', String(Math.round(_zahl(A.anzahl)))]);
      if (_zahl(A.umkreis_m) > 0) q.push(['markt_umkreis_km', String(_r2(_zahl(A.umkreis_m) / 1000))]);
    }
  }
  return q;
}
/** v7375 · Marktdurchschnitt nach Abschlag (Neuvermietung ohne Mietpreisbremse) wie die App: derselbe Kern
 *  (DpMietpotenzial.marktQmObjekt, den auch potenzial.js msMarktQuery ruft), dasselbe Feld am Objekt (ds2_marktmiete,
 *  „Marktmiete“ im Reiter Miete), dieselben Abschlagsstufen (config.js mieteAngebotAbschlag über frontend-konstanten.json),
 *  dieselbe Liste der Landesverordnungen (kappungsgrenzen.json). Bis v7375 fehlte markt_qm hier, und die Route rechnete
 *  Vergleichsmiete × 1,2 (Lindenallee 8,34 bis 8,75 statt 7,43 €/m²). Nur eine Zahl, kein Quellenname.
 *  Zahlen am Objekt liest der Backend-Kern ohne parseDe: deshalb hier vorher mit _zahl („9.5“ ist 9,5, nicht 95). */
let _abCfg;
function _abschlagCfg() {
  if (_abCfg === undefined) { try { _abCfg = (require('../../generated/frontend-konstanten.json').daten || {}).miete_angebot_abschlag || null; } catch (e) { _abCfg = null; } }
  return _abCfg;
}
/* v7400 · Marcel 10.12.2026 („hatten wir doch anders definiert“): ohne Objekt (also ohne Marktmiete im Feld ds2_marktmiete) nannte
   das Werkzeug Neuvermietung mit 120 % der Vergleichsmiete (8,98 €/m²), obwohl dieselbe Antwort Angebotsmieten am Ort (8,77 €/m²)
   kannte. Jetzt geht die gemessene Angebotsmiete (Median, kostenlos, nur die Kennzahl) an die Stelle des Feldes, und es rechnet
   DERSELBE Kern wie die App (marktQmObjekt mit abschlagObjekt). Ein Objekt mit eigener Marktmiete behält sie (sie geht vor).
   angebot = { qm (Median), einwohner (Gemeinde, für die Stufe „entspannt“ wie _marktdaten.zensus.einwohner der App) } | null */
function _getMarkt(werte, angebot) {
  const eigen = _zahl(werte && werte.ds2_marktmiete) > 0;
  const aq = angebot && _zahl(angebot.qm) > 0 ? _zahl(angebot.qm) : null;
  return (f) => (f === 'baujahr' ? werte[f] : (f === 'ds2_marktmiete' && !eigen && aq ? aq : _zahl(werte[f])));
}
function _abschlagOpt(werte, ags, angebot) {
  const cfg = _abschlagCfg(); if (!cfg || !cfg.stufen) return null;
  let kapp = null; try { kapp = require('../rechenkerne').qcKerne().kappDaten || null; } catch (e) { kapp = null; }
  let md = _json(werte._marktdaten);
  if (!md && angebot && _zahl(angebot.einwohner) > 0) md = { zensus: { einwohner: _zahl(angebot.einwohner) } };
  return { cfg: cfg, kapp_daten: kapp, ags: ags ? String(ags) : null, mfh: _json(werte._mfh), marktdaten: md };
}
/* v7410 · Marcel 10.12.2026: der Marktdurchschnitt geht OHNE Abschlag an die Route, nur als Einordnung unter dem Maximum
   (Oberwert × Faktor, Kern neuMaximum). Derselbe Kern wie die App (potenzial.js msMarktQuery → marktQmNeu). */
function _marktQm(werte, ags, Km, angebot) {
  if (!Km || !werte) return null;
  if (typeof Km.marktQmNeu === 'function') { try { return Km.marktQmNeu(_getMarkt(werte, angebot)); } catch (e) { return null; } }
  return null;
}
/** v7410 · Angaben zum Marktdurchschnitt der Angebote (ohne Abschlag) für die Antwort: nur Einordnung.
 *  → { markt_eur_qm, herkunft } | null */
function _marktAngaben(werte, ags, angebot, Km) {
  Km = _Km(Km);
  const get = _getMarkt(werte || {}, angebot), mq = get('ds2_marktmiete');
  if (!(mq > 0)) return null;
  const eigen = _zahl(werte && werte.ds2_marktmiete) > 0;
  return { markt_eur_qm: _r2(mq),
    herkunft: eigen ? 'Marktmiete am Objekt (Reiter Miete)' : 'aktueller Marktdurchschnitt aus Angeboten am Ort (Median' + (angebot && angebot.anzahl ? ' aus ' + angebot.anzahl + ' Angeboten' : '') + ')' };
}
/** v7400 · Angebotsmiete am Ort ohne Objekt: derselbe kostenlose Abruf wie wohnung_bewerten (v7280, nur die Kennzahl, kein
 *  Quellenname). Mit Straße an der Anschrift, sonst um die Ortsmitte. → { verfuegbar, median_eur_qm, q25_eur_qm, q75_eur_qm,
 *  anzahl, umkreis_m, ortsmitte } | null */
async function _angebotAmOrt(w, ags, mbJson) {
  mbJson = mbJson || (async (pfad, q) => { const r = await mb().mbHolen(pfad, q); return r && r.status === 200 ? r.data : null; });
  w = w || {};
  const ort = [w.plz, w.ort].filter(Boolean).join(' ');
  if (!ort) return null;
  const mitStr = !!(w.str && String(w.str).trim());
  let g = mitStr ? await mbJson('/geocode', { address: [String(w.str).trim() + (w.hnr ? ' ' + String(w.hnr).trim() : ''), ort].join(', ') }).catch(() => null) : null;
  let ortsmitte = false;
  if (!(g && _zahl(g.lat) != null && _zahl(g.lon) != null)) { g = await mbJson('/geocode', { address: ort }).catch(() => null); ortsmitte = true; }
  if (!(g && _zahl(g.lat) != null && _zahl(g.lon) != null)) return null;
  const art = String(w.objart || 'ETW').toLowerCase();
  const q = { lat: String(_zahl(g.lat)), lon: String(_zahl(g.lon)), type: art === 'mfh' ? 'etw' : art };
  if (_zahl(w.wfl) > 0) q.area = String(Math.round(_zahl(w.wfl)));
  if (parseInt(w.baujahr, 10) > 1500) q.year = String(parseInt(w.baujahr, 10));
  if (ags) q.ags = String(ags);
  const a = await mbJson('/markt/angebotsmiete', q).catch(() => null);
  return a && a.verfuegbar && _zahl(a.median_eur_qm) > 0 ? Object.assign({}, a, { ortsmitte }) : null;
}
/** Route mit nur freigegebenen Werten (Ausgabe verlässt DealPilot), → Antwort oder null */
async function routeHolen(userId, paare) {
  const qo = {}; (paare || []).forEach(([k, v]) => { qo[k] = v; });
  const r = await mb().mietspiegelHolen(userId, qo, { nurFrei: true });
  return r && r.status === 200 && r.data && !r.data.error ? r.data : null;
}

/** Neuvermietung ohne Bremse: Einstellung des Kontos (miete-regel.js, browser_vorgaben keys.dp_miete_neu_faktor). Bei 120 % nichts. */
async function _faktorOhne(userId) {
  try {
    const r = await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'browser_vorgaben'", [userId]);
    const w = r.rowCount ? _json(r.rows[0].wert) : null;
    const v = parseFloat(w && w.keys ? w.keys.dp_miete_neu_faktor : NaN);
    const t = [1.1, 1.15, 1.2].find((o) => Math.abs(o - v) < 0.001);
    return t && Math.abs(t - 1.2) >= 0.001 ? t : null;
  } catch (e) { return null; }
}

async function _objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await query('SELECT id, data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  let d = r.rows[0].data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = {}; } }
  return { id: r.rows[0].id, d: d || {} };
}

/* Wohnungen eines Objekts mit erfassten Einheiten (_mfh.einheiten, ohne Gewerbe, mit Fläche) */
function _einheiten(d) {
  const m = d && d._mfh;
  const l = m && Array.isArray(m.einheiten) ? m.einheiten : [];
  return l.filter((e) => e && e.art !== 'gewerbe' && _zahl(e.wfl) > 0);
}

/* ── Gemeinde finden: AGS direkt, PLZ (AgsResolver im mb-Backend), Ort (öffentliches PLZ-Verzeichnis wie marktmiete) ── */
async function _ags(a, d) {
  const roh = String(a.ags || '').replace(/\D/g, '');
  if (roh.length === 8) return { ags: roh, weg: 'Gemeindeschlüssel' };
  if (d && d._potenzial && d._potenzial.ags && String(d._potenzial.plz) === String(d.plz || '')) return { ags: String(d._potenzial.ags), weg: 'Objekt' };
  const plz = /^\d{5}$/.test(String(a.plz || '').trim()) ? String(a.plz).trim() : null;
  if (plz) {
    try { const r = await mb().mbHolen('/ags', { plz }); const g = r && r.data && r.data.gemeinde_ags; if (g) return { ags: String(g), weg: 'PLZ ' + plz }; } catch (e) { /* weiter */ }
  }
  const ort = a.ort ? String(a.ort).trim().slice(0, 80) : '';
  if (ort) {
    const flach = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 5000);
    try {
      const r = await fetch('https://openplzapi.org/de/Localities?name=' + encodeURIComponent(ort), { signal: ac.signal });
      const l = r.ok ? await r.json() : null;
      const z = Array.isArray(l) ? (l.find((x) => flach(x.name) === flach(ort) && x.municipality && x.municipality.key) || l.find((x) => x.municipality && x.municipality.key)) : null;
      if (z) return { ags: String(z.municipality.key), weg: 'Ort ' + ort };
    } catch (e) { /* weiter */ } finally { clearTimeout(t); }
  }
  return null;
}

/* ── Aufbereitung einer Routen-Antwort (eine Wohnung) ── */
function _stufe(s) {
  const v = s.vergleich_wohnung;
  if (v && v.quelle === 'mietspiegel') {
    if (s.werte_einzelwert) return { kennung: 'mietspiegel_einzelwert', text: 'Mietspiegelwert der Stadt (' + (s.art === 'qualifiziert' ? 'qualifizierter' : 'einfacher') + ' Mietspiegel), nur der Wert dieser Anfrage' };
    return { kennung: s.art === 'qualifiziert' ? 'mietspiegel_qualifiziert' : 'mietspiegel_einfach',
      text: s.art === 'qualifiziert' ? 'qualifizierter Mietspiegel (§ 558d BGB)' : 'einfacher Mietspiegel (§ 558c BGB)' };
  }
  if (v && v.quelle === 'naeherung') return { kennung: 'naeherung_n', text: 'DealPilot-Näherung (Stufe N), kein Mietspiegel, nicht amtlich' };
  if (v && v.quelle) return { kennung: String(v.quelle), text: v.etikett || String(v.quelle) };
  return { kennung: 'kein_wert', text: 'kein Wert' };
}

function _wohnung(s, wfl) {
  const v = s.vergleich_wohnung || null, w = s.werte || null, n = s.naeherung || null, z = s.ziel_maximum || null;
  const stufe = _stufe(s);
  const out = { wohnflaeche_m2: s.wfl_wohnung || wfl || null, stufe: stufe.kennung, stufe_text: stufe.text };
  if (v) {
    out.ortsuebliche_vergleichsmiete = {
      eur_qm: v.qm, unten_eur_qm: v.unten, mittel_eur_qm: v.mittel, oben_eur_qm: v.oben, ungefaehr: !!v.ca,
      eur_monat: out.wohnflaeche_m2 ? _r2(v.qm * out.wohnflaeche_m2) : null,
      eur_monat_spanne: out.wohnflaeche_m2 ? [_r2(v.unten * out.wohnflaeche_m2), _r2(v.oben * out.wohnflaeche_m2)] : null,
      einordnung: v.einordnung ? v.einordnung.text : null, einordnung_wahl: v.einordnung ? v.einordnung.wahl : null,
      etikett: v.etikett || null, herkunft: v.herkunft || null, genauigkeit: v.genauigkeit || null,
      haus: v.haus || null, haus_zuschlag_pct: v.haus_zuschlag_pct || null };
  }
  if (w && w.mittel > 0) {
    out.mietspiegel_feld = { unten_eur_qm: w.unten, mittel_eur_qm: w.mittel, oben_eur_qm: w.oben,
      feld: s.werte_einzelwert ? null : (w.zelle || null),
      rechenweg: s.werte_einzelwert ? 'nicht ausgegeben (Rechtevorbehalt des Mietspiegels, nur der Wert dieser Anfrage)' : (w.rechnung || null), seite: s.werte_einzelwert ? null : (w.seite || null),
      hinweise: w.hinweise || [] };
  }
  if (n && n.qm > 0) {
    out.naeherung = { eur_qm: n.qm, unten_eur_qm: n.unten, oben_eur_qm: n.oben, text: n.text || null, genauigkeit: n.genauigkeit_text || null,
      rechenweg: n.rechnung || null, erlaeuterung: n.text_detail || null, stand: n.stand || null,
      zensus_bestandsmiete: n.zensus ? { eur_qm: n.zensus.gesamt, baujahrklasse: n.zensus.baujahr || null, flaechenklasse: n.zensus.flaeche || null, stichtag: n.zensus.stichtag || null,
        bedeutung: 'Bestandsmiete aller Mietverhältnisse 2022 (Zensus 2022), keine Vergleichsmiete' } : null,
      lizenz: n.lizenz || null, hinweise: n.hinweise || [] };
  }
  if (z) {
    out.potenzielle_miete = { bestand_zulaessig_eur_qm: z.bestand_zulaessig_qm, bestand_max_eur_qm: z.bestand_max_qm,
      neuvermietung_max_eur_qm: z.neu_max_qm, neuvermietung_ohne_oberwert_eur_qm: z.neu_zulaessig_qm,
      /* v7410 · Maximum = Oberwert × Faktor (mit Bremse + 10 %), Schnitt und Spanne aus der genauesten Quelle, Angebote nachrangig, nur als Einordnung */
      faktor_neuvermietung: z.faktor, grundlage_neuvermietung: z.grundlage_neu || null, neuvermietung: z.neuvermietung || null,
      mietpreisbremse_gilt: z.bremse_gilt, neubau: !!z.neubau, bedingung: z.bedingung || null, warnung: z.warnung || null,
      texte: z.texte || [], hinweis: z.hinweis || null, rechtsstand: z.stand || null,
      hochrechnung: require('./strategie').HOCHRECHNUNG };   /* v6450 · Marcel 07.12.2026: sagen, wenn als Investor hochgerechnet */
  }
  if (w && !(w.mittel > 0) && (w.hinweise || []).length) out.kein_wert_grund = w.hinweise;
  if (s.werte_ende_text) out.tabellenende = s.werte_ende_text;
  if (s.haus_ausgeschlossen) out.haus_ausgeschlossen = s.haus_hinweis || 'Der Mietspiegel gilt nicht für Häuser dieser Art.';
  if (s.vergleich_fehler) out.fehler = s.vergleich_fehler;
  return out;
}

function _mietspiegelKopf(s) {
  const gesperrtWerte = !!s.werte_gesperrt;
  const einzel = !!s.werte_einzelwert;
  const k = { vorhanden: s.gefunden === true && (s.art === 'qualifiziert' || s.art === 'einfach'),
    gemeinde: s.gemeinde || (s.naeherung && s.naeherung.gemeinde) || (s.werte && s.werte.gemeinde) || null, land: s.land || null, ags: s.ags || null,
    art: s.art || null, art_text: s.art === 'qualifiziert' ? 'qualifizierter Mietspiegel (§ 558d BGB)' : s.art === 'einfach' ? 'einfacher Mietspiegel (§ 558c BGB)'
      : s.art === 'keiner' ? 'die Gemeinde hat keinen Mietspiegel' : s.art === 'unklar' ? 'nicht belegt, ob es einen Mietspiegel gibt' : 'kein Mietspiegel bekannt',
    stand: _datum(s.stand), erhebungsstichtag: _datum(s.erhebungsstichtag), gueltig_ab: _datum(s.gueltig_ab), gueltig_bis: _datum(s.gueltig_bis),
    vermutung_558d_bis: s.art === 'qualifiziert' ? _datum(s.vermutung_bis) : null,
    form: s.form || null, zugang: s.zugang || null, preis: s.preis || null,
    werte_in_dealpilot: einzel ? 'nur_einzelwert' : (s.werte_verfuegbar ? 'frei' : (gesperrtWerte ? 'nicht_ausgebbar' : 'keine')),
    geltungsbereich: null, hinweis: s.hinweis && !gesperrtWerte ? s.hinweis : null };
  /* Herausgeber: Stadt, Gemeinde oder Gutachterausschuss mit Namen; ein Verbands-Mietspiegel ohne Namen (Gruppe b) */
  if (gesperrtWerte) k.herausgeber = 'Mieter- und Vermieterverbände (Werte mit Rechtevorbehalt, DealPilot gibt sie nicht aus)';
  else k.herausgeber = s.ersteller || null;
  /* Link zum Original: wo frei bzw. der Weg dorthin (CLAUDE.md: wo kein Wert vorliegt, bekommt der Kunde den Weg) */
  k.link = s.url || null;
  if (s.werte && s.werte.dokument && !einzel) k.dokument = s.werte.dokument;
  if (s.werte && s.werte.url && !einzel) k.link_dokument = s.werte.url;
  if (s.haus_regel) k.haeuser = s.haus_regel === 'ausgeschlossen' ? 'gilt nicht für Ein-/Zweifamilienhäuser' : s.haus_regel === 'orientierung' ? 'für Häuser nur als Orientierung' : s.haus_regel === 'zuschlag' ? 'für Häuser mit Zuschlag laut Mietspiegel' : s.haus_regel;
  if (!s.gefunden && s.hinweis) k.weg = s.hinweis;
  return k;
}

function _auswahl(s, angaben) {
  const a = s.auswahl || null;
  if (!a) return null;
  const einzel = !!s.werte_einzelwert;
  return {
    lage: (a.lage || []).map((x) => ({ schluessel: x.schluessel, label: x.label, standard: !!x.standard })),
    lage_gebiete: (a.lage_gebiet || []).map((x) => ({ schluessel: x.schluessel, label: x.label })),
    ausstattung: (a.ausstattung || []).map((x) => ({ schluessel: x.schluessel, label: x.label, standard: !!x.standard })),
    /* Zu-/Abschläge: Beträge nur bei frei nutzbaren Mietspiegeln (M8: aus gesperrten keine Liste mit Werten) */
    zu_abschlaege: (a.merkmale || []).map((x) => ({ merkmal: x.merkmal, label: x.label, art: x.art === 'pct' ? '%' : '€/m²', wert: einzel ? null : x.wert })),
    lage_noetig: !!a.lage_noetig,
    gewaehlt: { lage: angaben.lage || null, ausstattung: angaben.ausstattung || null, merkmale: angaben.merkmale || null } };
}

function _fehlend(s, q, angaben) {
  const f = [];
  if (!q.baujahr) f.push({ feld: 'baujahr', warum: 'Der Mietspiegel ordnet nach Baualter, ohne Baujahr gibt es keine Vergleichsmiete.' });
  if (!q.wfl && !q.wfl_objekt) f.push({ feld: 'wohnflaeche', warum: 'Der Mietspiegel ordnet nach Wohnungsgröße, ohne Wohnfläche gibt es keine Vergleichsmiete.' });
  if (s.lage_fehlt) f.push({ feld: 'lage oder strasse + hnr', warum: s.lage_fehlt });
  else if (s.auswahl && (s.auswahl.lage || []).length > 1 && !angaben.lage && !s.lage_wahl) {
    const std = s.auswahl.lage.find((x) => x.standard);
    f.push({ feld: 'lage', warum: std ? 'Wohnlage laut Mietspiegel nicht angegeben, gerechnet mit dem Standard des Dokuments (' + std.label + ').'
      : 'Wohnlage laut Mietspiegel nicht angegeben. Der Mietspiegel unterscheidet sie und hat keinen Standard, ohne Angabe gibt es keinen Wert (Auswahl unter auswahl.lage).' });
  }
  if (s.auswahl && (s.auswahl.ausstattung || []).length > 1 && !angaben.ausstattung) f.push({ feld: 'ausstattung', warum: 'Ausstattung laut Mietspiegel nicht angegeben, gerechnet mit dem Standard des Dokuments.' });
  if (s.auswahl && (s.auswahl.merkmale || []).length && !angaben.merkmale) f.push({ feld: 'merkmale', warum: 'Keine Zu- oder Abschlagsmerkmale angegeben, die Liste steht unter auswahl.zu_abschlaege.' });
  if (!angaben.objektart) f.push({ feld: 'objektart', warum: 'Für Häuser gelten eigene Regeln des Mietspiegels (Zuschlag, Orientierung oder ausgeschlossen).' });
  return f;
}

/** v7410 · Neuvermietung aus der Rechnung der Route (ziel_maximum.neuvermietung, Kern neuMaximum), keine eigene Zahl.
 *  Marcel 10.12.2026: „es muss hervorgehen was max geht und was der schnitt und die spanne ist“ und „wo wir ortsübliche
 *  vergleichsmieten haben die genauer sind … die sollten wir dann nehmen“. Gerechnet wird mit dem Maximum (Oberwert × Faktor,
 *  mit Bremse Oberwert plus 10 %). Schnitt und Spanne kommen aus derselben, genauesten Quelle wie die Vergleichsmiete
 *  (Mietspiegel, sonst DealPilot-Näherung), die Angebote im Umkreis stehen nachrangig in einer zweiten Zeile.
 *  → { max_qm, schnitt_qm, spanne {von, bis}, herkunft, angebote {schnitt_qm, spanne, anzahl, umkreis_km}, grundlage, faktor,
 *      satz, einordnung, angebote_satz, rechenweg } | null */
function _neuvermietung(wohnungen, werte, ags, angebot, fo, Km) {
  const pms = (wohnungen || []).map((w) => w.potenzielle_miete).filter((p) => p && _zahl(p.neuvermietung_max_eur_qm) > 0);
  const eigen = _zahl(werte && werte.ds2_marktmiete) > 0;
  const A = !eigen && angebot ? angebot : null;
  const mq = eigen ? _r2(_zahl(werte.ds2_marktmiete)) : (A && _zahl(A.qm) > 0 ? _r2(_zahl(A.qm)) : null);
  const mOpt = { markt_qm: mq, markt_von: A ? A.q25_eur_qm : null, markt_bis: A ? A.q75_eur_qm : null, anzahl: A ? A.anzahl : null,
    umkreis_km: A && _zahl(A.umkreis_m) > 0 ? _zahl(A.umkreis_m) / 1000 : null };
  if (!pms.length) {
    /* ohne Vergleichsmiete: der Schnitt der Angebote selbst (nur ohne Bremse, Kern neuMaximum) */
    if (!mq) return null;
    const nm = _Km(Km).neuMaximum(Object.assign({ bremse_gilt: false }, mOpt));
    return nm ? { max_qm: nm.qm, schnitt_qm: nm.schnitt_qm, spanne: nm.spanne, herkunft: nm.herkunft, angebote: nm.angebote, grundlage: 'angebote_im_umkreis', faktor: null,
      satz: nm.satz, einordnung: nm.einordnung, angebote_satz: null } : null;
  }
  const qs = pms.map((p) => _zahl(p.neuvermietung_max_eur_qm));
  const lo = Math.min(...qs), hi = Math.max(...qs);
  const p0 = pms[0], mit = p0.mietpreisbremse_gilt !== false, nv0 = p0.neuvermietung || {};
  const f = mit ? 1.1 : (_zahl(p0.faktor_neuvermietung) || fo || 1.2);
  const wert = lo === hi ? _eur(hi) + ' €/m²' : 'je Wohnung ' + _eur(lo) + ' bis ' + _eur(hi) + ' €/m²';
  const satz = 'Neuvermietung: ' + wert + (mit ? ' (Oberwert plus 10 %, Mietpreisbremse' + (p0.mietpreisbremse_gilt == null ? ', ob sie gilt, bitte prüfen' : '') + ').'
    : ' (' + Math.round(f * 100) + ' % des Oberwerts).');
  return { max_qm: hi, schnitt_qm: nv0.schnitt_qm != null ? nv0.schnitt_qm : null, spanne: nv0.spanne || null, herkunft: nv0.herkunft || null, angebote: nv0.angebote || null,
    grundlage: mit ? 'mietpreisbremse' : 'oberwert_mal_faktor', faktor: f, satz,
    einordnung: nv0.einordnung || null, angebote_satz: nv0.angebote_satz || (mq ? null : 'Angebote im Umkreis liegen nicht vor.'),
    rechenweg: mit ? 'Oberwert der Vergleichsmiete × 1,10 (§ 556d BGB). Derselbe Rechenkern wie die App.'
      : 'Oberwert der Vergleichsmiete × ' + String(f).replace('.', ',') + ' (Einstellung des Kontos). Schnitt und Spanne stehen als Einordnung daneben, sie deckeln nicht. Derselbe Rechenkern wie die App.' };
}

/* ── Markdown ── */
function _md(e) {
  const L = [];
  const k = e.mietspiegel;
  L.push('## Mietspiegel und ortsübliche Vergleichsmiete: ' + (k.gemeinde || e.anfrage.ags || '?'));
  L.push('');
  L.push('| | |');
  L.push('|---|---|');
  L.push('| Mietspiegel | ' + (k.vorhanden ? k.art_text : k.art_text) + ' |');
  if (k.herausgeber) L.push('| Herausgeber | ' + k.herausgeber + ' |');
  if (k.stand) L.push('| Stand | ' + k.stand + ' |');
  if (k.gueltig_ab || k.gueltig_bis) L.push('| Gültig | ' + (k.gueltig_ab || '?') + ' bis ' + (k.gueltig_bis || '?') + ' |');
  if (k.vermutung_558d_bis) L.push('| Vermutung § 558d Abs. 3 BGB bis | ' + k.vermutung_558d_bis + ' |');
  if (k.haeuser) L.push('| Häuser | ' + k.haeuser + ' |');
  if (k.link) L.push('| Original | ' + k.link + ' |');
  L.push('| Werte in DealPilot | ' + ({ frei: 'frei nutzbar', nur_einzelwert: 'nur der Wert dieser Anfrage', nicht_ausgebbar: 'nicht ausgebbar (Rechtevorbehalt)', keine: 'keine' })[k.werte_in_dealpilot] + ' |');
  L.push('');
  const W = e.wohnungen || [];
  if (W.length) {
    L.push('| Wohnung | Stufe | Vergleichsmiete €/m² | Spanne €/m² | je Monat | Einordnung |');
    L.push('|---|---|---:|---:|---:|---|');
    W.forEach((w) => {
      const v = w.ortsuebliche_vergleichsmiete;
      L.push('| ' + (w.wohnflaeche_m2 ? _eur(w.wohnflaeche_m2).replace(',00', '') + ' m²' : '?') + ' | ' + w.stufe_text + ' | '
        + (v ? (v.ungefaehr ? 'ca. ' : '') + _eur(v.eur_qm) : 'kein Wert') + ' | ' + (v ? _eur(v.unten_eur_qm) + ' bis ' + _eur(v.oben_eur_qm) : '') + ' | '
        + (v && v.eur_monat != null ? _eur(v.eur_monat) + ' €' : '') + ' | ' + (v && v.einordnung_wahl ? v.einordnung_wahl : '') + ' |');
    });
    L.push('');
    const w0 = W[0];
    const rw = (w0.mietspiegel_feld && w0.mietspiegel_feld.rechenweg) || (w0.naeherung && w0.naeherung.rechenweg);
    if (rw) { L.push('**Berechnungsweg:** ' + rw); L.push(''); }
    if (w0.ortsuebliche_vergleichsmiete && w0.ortsuebliche_vergleichsmiete.herkunft) { L.push('**Herkunft:** ' + w0.ortsuebliche_vergleichsmiete.herkunft); L.push(''); }
    if (w0.potenzielle_miete && (w0.potenzielle_miete.texte || []).length) { L.push('**Mögliche Miete (Orientierung, keine Rechtsberatung):**'); w0.potenzielle_miete.texte.forEach((t) => L.push('- ' + t)); L.push(''); }
    if (w0.potenzielle_miete && w0.potenzielle_miete.hochrechnung) { L.push('_' + w0.potenzielle_miete.hochrechnung + '_'); L.push(''); }   /* v6450 */
    if (w0.tabellenende) { L.push('**Ende der Tabelle:** ' + w0.tabellenende); L.push(''); }
    if (w0.kein_wert_grund) { L.push('**Kein Wert, weil:** ' + w0.kein_wert_grund.join(' ')); L.push(''); }
  }
  if (e.neuvermietung && e.neuvermietung.satz) { L.push('**' + e.neuvermietung.satz.replace(/^Neuvermietung: /, 'Neuvermietung:** ') + (e.neuvermietung.rechenweg ? ' ' + e.neuvermietung.rechenweg : '')); if (e.neuvermietung.einordnung) L.push(e.neuvermietung.einordnung); if (e.neuvermietung.angebote_satz) L.push(e.neuvermietung.angebote_satz); L.push(''); }   /* v7400 · v7410 Schnitt und Spanne darunter */
  if (e.ist_miete) { L.push('**Ist-Miete (Bestand):** ' + _eur(e.ist_miete.eur_qm) + ' €/m² (' + e.ist_miete.herkunft + ')'); L.push(''); }
  if (e.ort && e.ort.mietpreisbremse) L.push('**Mietpreisbremse:** ' + (e.ort.mietpreisbremse.text || (e.ort.mietpreisbremse.gilt ? 'gilt' : 'gilt nicht')));
  if (e.ort && e.ort.kappungsgrenze) L.push('**Kappungsgrenze:** ' + (e.ort.kappungsgrenze.text || (e.ort.kappungsgrenze.pct + ' %')));
  if (e.ort) L.push('');
  if ((e.fehlende_angaben || []).length) { L.push('**Fehlende Angaben:**'); e.fehlende_angaben.forEach((f) => L.push('- ' + f.feld + ': ' + f.warum)); L.push(''); }
  if ((e.einschraenkungen || []).length) { L.push('**Einschränkungen:**'); e.einschraenkungen.forEach((t) => L.push('- ' + t)); }
  return L.join('\n');
}

const BEGRIFFE = {
  ortsuebliche_vergleichsmiete: 'Miete nach § 558 Abs. 2 BGB für vergleichbare Wohnungen der Gemeinde (Neuvertrags- und geänderte Bestandsmieten der letzten sechs Jahre). Maßstab für Mieterhöhungen im Bestand.',
  mietspiegel: 'Übersicht der ortsüblichen Vergleichsmiete der Gemeinde. Qualifiziert (§ 558d BGB): wissenschaftlich erstellt, Vermutungswirkung. Einfach (§ 558c BGB): ohne Vermutungswirkung.',
  angebotsmiete_marktmiete: 'Geforderte Mieten in aktuellen Inseraten. Keine Vergleichsmiete. In diesem Werkzeug nicht enthalten, dafür marktmiete.',
  ist_bestandsmiete: 'Die tatsächlich vereinbarte Miete eines Mietverhältnisses.',
  geschaetzte_potenzielle_miete: 'Was nach Mietrecht höchstens erreichbar wäre (Bestand bis zur Vergleichsmiete in Schritten der Kappungsgrenze, Neuvermietung mit oder ohne Mietpreisbremse). Orientierung, keine Rechtsberatung.',
  naeherung_stufe_n: 'DealPilot-Näherung der Vergleichsmiete, wo kein nutzbarer Mietspiegel vorliegt. Abgeleitet aus der Zensus-Bestandsmiete der Gemeinde, kalibriert an Mietspiegeln der Region. Kein Mietspiegel, nicht amtlich.'
};

/* ── Werkzeug ── */
async function mietspiegel(ctx, args) {
  const a = Object.assign({}, args || {});
  const userId = ctx.userId;
  let o = null, d = {};
  if (a.id) {
    o = await _objekt(userId, a.id);
    if (!o) return { ok: false, gefunden: false, hinweis: 'Kein eigenes Objekt mit dieser id. Erst objekte_liste aufrufen, dann die id übergeben.' };
    d = o.d;
    if (ctx.merkeObjekt) ctx.merkeObjekt(o.id);
  }
  /* Angaben: Argumente gehen vor gespeicherten Objektwerten */
  const werte = Object.assign({}, d);
  const setz = (feld, v) => { if (v != null && String(v).trim() !== '') werte[feld] = String(v); };
  setz('baujahr', a.baujahr); setz('wfl', a.wohnflaeche); setz('objart', a.objektart); setz('einheiten', a.einheiten);
  setz('str', a.strasse); setz('hnr', a.hnr); setz('ms_lage', a.lage); setz('ms_ausst', a.ausstattung);
  setz('ms_merk', Array.isArray(a.merkmale) ? a.merkmale.join(',') : a.merkmale);
  setz('mod_punkte', a.modernisierungspunkte); setz('standardstufe', a.standardstufe); setz('mikrolage', a.mikrolage); setz('ds2_zustand', a.zustand);
  setz('plz', a.plz); setz('ort', a.ort);

  const ag = await _ags({ ags: a.ags, plz: werte.plz, ort: werte.ort }, o && !a.plz && !a.ags ? d : null);
  if (!ag) return { ok: false, gefunden: false, hinweis: 'Zu dieser Angabe finde ich keine Gemeinde. Bitte PLZ, Ort oder Gemeindeschlüssel nennen.', anfrage: { plz: werte.plz || null, ort: werte.ort || null } };

  const bj = parseInt(werte.baujahr, 10);
  const fo = await _faktorOhne(userId);
  const angaben = { lage: werte.ms_lage || null, ausstattung: werte.ms_ausst || null, merkmale: werte.ms_merk || null, objektart: werte.objart || null };

  /* Wohnungen: wie potenzial.js msWerteFuer. Mit erfassten Einheiten je Wohnungsgröße (&wfl=&einheiten=n), sonst das ganze
     Objekt (&wfl_objekt=&einheiten=), die Route teilt dann nach EINER Regel (naeherung.js wohnungQuery). */
  /* v7400 · ohne Objekt: Angebotsmiete am Ort (kostenlos). v7410: nur Einordnung (Schnitt, Spanne) unter dem Maximum bei
     Neuvermietung, ohne Vergleichsmiete selbst der Wert. Mit Objekt gilt nur das Feld am Objekt (wie die App). */
  let ort = null, ortRoh = null;
  try { const r = await mb().mbHolen('/schnell/ort', { ags: ag.ags }); if (r && r.status === 200 && r.data) { ortRoh = r.data; ort = { mietpreisbremse: r.data.mietpreisbremse || null, kappungsgrenze: r.data.kappung || null }; } } catch (e) { ort = null; }
  let angebot = null;
  if (!o) {
    const am = await _angebotAmOrt(werte, ag.ags).catch(() => null);
    if (am) angebot = Object.assign({ qm: am.median_eur_qm }, am,
      ortRoh && ortRoh.einwohner && ortRoh.einwohner.ebene === 'gemeinde' && _zahl(ortRoh.einwohner.wert) > 0 ? { einwohner: _zahl(ortRoh.einwohner.wert) } : {});
  }
  const anfragen = [];
  const basis = (o2) => routeAnfrage(werte, Object.assign({ ags: ag.ags, faktor_ohne: fo, angebot: angebot }, o2));   /* v6510d · EINE Abfrage, Kern */
  const eh = o && !a.wohnflaeche ? _einheiten(d) : [];
  if (eh.length) {
    const nE = _Km().msEinheitenZahl(d._mfh.einheiten);   /* wie die App: alle erfassten Wohnungen, auch ohne Fläche */
    const flaechen = [...new Set(eh.map((e) => Math.round(_zahl(e.wfl) * 100) / 100))].slice(0, 20);
    flaechen.forEach((fl) => anfragen.push({ wfl: fl, anzahl: eh.filter((e) => Math.round(_zahl(e.wfl) * 100) / 100 === fl).length,
      q: basis({ wfl: fl, ganz: false, einheiten_erfasst: nE }) }));
  } else {
    const fl = Math.round((_zahl(werte.wfl) || 0) * 100) / 100;
    if (fl > 0) anfragen.push({ wfl: fl, anzahl: 1, ganzes_objekt: true, q: basis({ wfl: fl, ganz: true }) });
    else anfragen.push({ wfl: null, anzahl: 0, q: basis({}) });
  }

  const antworten = [];
  for (const an of anfragen) {
    const qo = {}; an.q.forEach(([k, v]) => { qo[k] = v; });
    const r = await mb().mietspiegelHolen(userId, qo, { nurFrei: true });
    if (!r || r.status !== 200 || !r.data || r.data.error) return { ok: false, fehler: (r && r.data && (r.data.error || r.data.message)) || 'Mietspiegel-Dienst nicht erreichbar', anfrage: { ags: ag.ags } };
    antworten.push({ an, s: r.data, query: qo });
  }
  const s0 = antworten[0].s;

  /* Mietpreisbremse und Kappungsgrenze der Gemeinde (mb-Backend /schnell/ort, dieselben Dateien wie die Route): v7400 oben geholt */

  const wohnungen = antworten.map((x) => Object.assign(_wohnung(x.s, x.an.wfl), x.an.anzahl > 1 ? { anzahl_wohnungen: x.an.anzahl } : {},
    x.s.wohnungen > 1 ? { wohnungen_im_objekt: x.s.wohnungen } : {}));
  const qErste = antworten[0].query;
  const fehlend = _fehlend(s0, qErste, angaben);
  const ein = [];
  if (s0.werte_einzelwert) ein.push('Der Mietspiegel dieser Stadt steht unter Rechtevorbehalt. DealPilot gibt nur den einen Wert dieser Anfrage aus, keine Tabelle, keine Zu- oder Abschlagsbeträge.');
  if (s0.werte_gesperrt) ein.push('Der Mietspiegel ist ein Verbands-Mietspiegel mit Rechtevorbehalt. DealPilot gibt seine Werte nicht aus und rechnet mit der DealPilot-Näherung (Stufe N). Das Original liegt unter dem Link.');
  if (!s0.gefunden || s0.art === 'keiner' || s0.art === 'unklar') ein.push('Für diese Gemeinde liegt kein Mietspiegel vor. Die Vergleichsmiete stammt aus der DealPilot-Näherung (Stufe N) und ist kein Mietspiegelwert.');
  if (s0.vermutung_bis && /^\d{4}-\d{2}-\d{2}$/.test(s0.vermutung_bis) && s0.vermutung_bis < new Date().toISOString().slice(0, 10)) ein.push('Die Frist des § 558d Abs. 2 BGB ist laut DealPilot-Verzeichnis abgelaufen, die Vermutungswirkung kann entfallen sein.');
  if (s0.lage_wahl && s0.lage_wahl.text) ein.push(s0.lage_wahl.text + (s0.lage_wahl.vermerk ? ' (' + s0.lage_wahl.vermerk + ')' : ''));
  ein.push('Orientierung, keine Rechtsberatung. Für ein Mieterhöhungsverlangen gelten der Mietspiegel selbst, drei Vergleichswohnungen oder ein Gutachten (§ 558a BGB).');

  let ist = null;
  if (_zahl(a.ist_miete_eur_qm) > 0) ist = { eur_qm: _zahl(a.ist_miete_eur_qm), herkunft: 'Angabe in der Frage' };
  else if (o && _zahl(d.nkm) > 0 && _zahl(d.wfl) > 0) ist = { eur_qm: _r2(_zahl(d.nkm) / _zahl(d.wfl)), eur_monat: _zahl(d.nkm), herkunft: 'Nettokaltmiete des Objekts in DealPilot (ganzes Objekt / Wohnfläche)' };

  const erg = {
    ok: true,
    anfrage: { ags: ag.ags, gefunden_ueber: ag.weg, objekt_id: o ? o.id : null, baujahr: bj > 1000 ? bj : null,
      wohnflaeche: anfragen[0].wfl, objektart: angaben.objektart, lage: angaben.lage, ausstattung: angaben.ausstattung, merkmale: angaben.merkmale,
      strasse: werte.str || null, hnr: werte.hnr || null },
    mietspiegel: _mietspiegelKopf(s0),
    auswahl: _auswahl(s0, angaben),
    wohnungen,
    ist_miete: ist,
    neuvermietung: _neuvermietung(wohnungen, werte, ag.ags, angebot, fo),
    ort,
    fehlende_angaben: fehlend,
    einschraenkungen: ein,
    begriffe: BEGRIFFE,
    rechnung: 'Gerechnet in DealPilot mit derselben Route wie der Reiter Miete der App (Mietspiegel, Wertedatei, Näherung Stufe N, Vergleichsmiete der Wohnung). Keine eigene Rechnung von Claude.',
    hinweis: 'Nenne Mietspiegel (Art, Stand, Gültigkeit, Link) und die ortsübliche Vergleichsmiete je m² und je Monat mit Stufe. Halte die Begriffe getrennt (begriffe): '
      + 'Vergleichsmiete, Mietspiegel, Angebotsmiete, Ist-Miete, potenzielle Miete nie vermischen. Keine Websuche als Wert und keine eigene Schätzung. '
      + 'Ist stufe naeherung_n, sag ausdrücklich, dass es kein Mietspiegelwert ist. Fehlende Angaben nennen und erfragen. Keine Datenquellen oder Portale nennen. '
      + 'Nennst du die mögliche Miete (potenzielle_miete), sag den Satz unter hochrechnung dazu. Für die Neuvermietung nimm den Satz unter neuvermietung.satz wörtlich und nenne darunter neuvermietung.einordnung (Schnitt und Spanne mit Herkunft) und, falls vorhanden, neuvermietung.angebote_satz. Gerechnet wird mit dem Maximum. '
      + require('./strategie').INVESTOR_MIETE + ' ' + require('./strategie').ABGLEICH_MIETE
  };
  erg._darstellung = { markdown: _md(erg) };
  return erg;
}

const WERKZEUGE = [
  { name: 'mietspiegel', stufe: 'lesen', fn: mietspiegel, titel: 'Mietspiegel und ortsübliche Vergleichsmiete',
    beschreibung: 'MIETSPIEGEL und ORTSÜBLICHE VERGLEICHSMIETE aus DealPilot für eine Gemeinde (ort, plz oder ags) oder ein eigenes Objekt (id). '
      + 'Nutze dieses Werkzeug bei JEDER Frage nach Mietspiegel, Vergleichsmiete, ortsüblicher Miete, zulässiger Miethöhe, Mieterhöhung, '
      + 'Kappungsgrenze oder Mietpreisbremse, statt einer Websuche oder einer eigenen Schätzung. Liefert: ob es einen Mietspiegel gibt, '
      + 'Art (qualifiziert oder einfach), Stand, Gültigkeit, Herausgeber, Link zum Original, Tabellenfeld bzw. Rechenweg, Spanne, Lage, '
      + 'Ausstattung und Zu-/Abschläge, die Vergleichsmiete je m² und je Monat, die mögliche Miete im Bestand und bei Neuvermietung, '
      + 'Mietpreisbremse und Kappungsgrenze, fehlende Angaben. Ohne nutzbaren Mietspiegel rechnet es die DealPilot-Näherung (Stufe N) '
      + 'und sagt das. Dieselbe Rechnung wie der Reiter Miete der App. Mit Baujahr und Wohnfläche wird es genau, mit Straße und Hausnummer '
      + 'kennt es in manchen Städten (z. B. Frankfurt) die Lage. Ohne Objekt misst es den Marktdurchschnitt aus Angeboten am Ort mit (kostenlos), '
      + 'und nennt ihn mit Spanne neben dem Maximum bei Neuvermietung (Oberwert × Faktor), wie die App. Kostet nichts. ' + require('./strategie').INVESTOR_MIETE,
    parameter: { type: 'object', properties: {
      id: { type: 'string', description: 'Objekt-UUID aus objekte_liste: nimmt Adresse, Baujahr, Wohnfläche, Einheiten und Merkmale des Objekts' },
      ort: { type: 'string', description: 'Gemeinde wörtlich aus der Frage, z. B. Bielefeld' },
      plz: { type: 'string', description: '5-stellige PLZ' },
      ags: { type: 'string', description: '8-stelliger Gemeindeschlüssel, nur wenn bekannt' },
      strasse: { type: 'string', description: 'Straße (für die Lage laut Mietspiegel, wo die Stadt ein Lage-Verzeichnis hat)' },
      hnr: { type: 'string', description: 'Hausnummer' },
      baujahr: { type: 'integer', description: 'Baujahr des Gebäudes' },
      wohnflaeche: { type: 'number', description: 'Wohnfläche der Wohnung in m² (bei einem ganzen Haus die Gesamtfläche, dann auch einheiten)' },
      einheiten: { type: 'integer', description: 'Zahl der Wohnungen im Objekt, nur bei ganzen Häusern' },
      objektart: { type: 'string', description: 'ETW, EFH, ZFH, MFH, DHH, RH' },
      lage: { type: 'string', description: 'Wohnlage laut Mietspiegel (schluessel aus auswahl.lage eines früheren Aufrufs, z. B. gut, 1 bis 10)' },
      ausstattung: { type: 'string', description: 'Ausstattung laut Mietspiegel (schluessel aus auswahl.ausstattung)' },
      merkmale: { type: 'array', items: { type: 'string' }, description: 'Zu-/Abschlagsmerkmale laut Mietspiegel (merkmal aus auswahl.zu_abschlaege)' },
      modernisierungspunkte: { type: 'number', description: 'Modernisierungspunkte nach Anlage 2 ImmoWertV (0 bis 20)' },
      standardstufe: { type: 'number', description: 'Standardstufe 1 bis 5' },
      zustand: { type: 'string', description: 'Zustand wie in DealPilot (z. B. gut, mittel, schlecht)' },
      ist_miete_eur_qm: { type: 'number', description: 'aktuelle Nettokaltmiete je m², nur wenn genannt (Vergleich Ist gegen Vergleichsmiete)' } },
      additionalProperties: false } }
];

module.exports = { WERKZEUGE, mietspiegel, _merkmalPaare, routeAnfrage, _marktQm, _marktAngaben, _angebotAmOrt, _neuvermietung, routeHolen, _wohnung, _mietspiegelKopf, _md, BEGRIFFE, _ags, _objekt, _zahl, _faktorOhne };   /* v7220 · _faktorOhne auch fuer mcp/bewertung.js */   /* v6060 · _ags/_objekt auch fuer mcp/miettabelle.js */
