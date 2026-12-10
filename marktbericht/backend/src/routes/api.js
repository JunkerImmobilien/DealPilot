// api.js — alle REST-Endpunkte. Bewusst /api/v1/marktbericht-Prefix,
// damit es 1:1 als zusätzlicher Router in DealPilots Express-Backend passt.
import express from 'express';
import { q, q1, ping, pool } from '../lib/db.js'; /* v966-delete: pool fuer die Transaktion */
import { cfg, aiEnabled, geoEnabled, geomapEnabled, destatisEnabled } from '../lib/config.js';
import { ReportOrchestrator } from '../services/ReportOrchestrator.js';
import { MarketAnalysisService } from '../services/MarketAnalysisService.js';
import { MicroLocationService } from '../services/MicroLocationService.js';
import { UmfeldService } from '../services/UmfeldService.js';   /* v5130 · KK6 Umfeld fuer den Eigennutzer-Check */
import { GeocodingService } from '../services/GeocodingService.js';
import { DealPilotImportService } from '../services/DealPilotImportService.js';
import { openaiSelfCheck, generateVerlaufText } from '../services/ReportGenerationService.js';
import { messeLage } from '../services/LageMessungService.js';   /* v2175 */
import { bwkAnsaetze } from '../lib/immowertv.js';   /* v2186 */
import * as Jahreswerte from '../services/JahreswerteService.js';   /* v3021 */
import { oeffentlich as abschlagOeffentlich, RECHERCHE as ABSCHLAG_RECHERCHE, aktive as abschlagAktive } from '../lib/angebot_abschlag.js';   /* v3021 */
import { jahreswerteRegister, jahreswerteStatus } from '../lib/jahreswerte.js';   /* v3021 */
import { angebotswertAusVerlauf } from '../lib/angebotswert_ausgabe.js';
import { adressePasst, UUID as BERICHT_UUID } from '../lib/bericht_zuordnung.js';   /* v6640 */
import { ohneKaufpreisAlsMiete } from '../lib/ki_text_pruefung.js';   /* v5950 */   /* v5450a2 */
import { indexreihen } from '../lib/indexreihen.js';                             /* v3026 */
import { mietspiegelFuer } from '../lib/mietspiegel/verzeichnis.js';              /* v3250 */
import { mietspiegelMitWerten } from '../lib/mietspiegel/werte.js';               /* v3255 */
import { stand as msWaechterStand } from '../services/MietspiegelWaechterService.js';   /* v5080 */
import { mietspiegelMitNaeherung } from '../lib/mietspiegel/naeherung.js';       /* v3266 */
import { vergleichsmieteWohnung, zielMaximum, signaleAus, mietsteigerungRate, fortschreibung, spanneFortschreiben, kappungsPfad } from '../lib/mietanker.js';   /* v3343 */
import { ausgabeWerteFuer as msAusgabeWerteFuer, hausAnwenden as msHausAnwenden } from '../lib/mietspiegel/werte.js';   /* M8 · eine Stelle für die Auswahl */   /* v3343, v5080 */
import { naeherungParameter as msNaeherungParameter, istHausArt as msIstHausArt, wohnungQuery as msWohnungQuery } from '../lib/mietspiegel/naeherung.js';   /* v3343 */
import { kappungFuer, mietpreisbremseFuer } from '../lib/kappung.js';           /* landing-dealcheck-5 */
import { zensusMieteAmStichtag, nkmIndexAm, NKM_INDEX } from '../lib/zensus_miete.js';   /* v3028 */
import { GeoMapImportService } from '../services/GeoMapImportService.js';
import { GeoMapConnector } from '../connectors/GeoMapConnector.js';
import { runLimited, limiterStats } from '../lib/limiter.js';
import { BorisConnector } from '../connectors/BorisConnector.js';
/* WADM-2 */
import { HarvestService } from '../services/HarvestService.js';
/* WIMP-3 */
import { MarktberichtImportService } from '../services/MarktberichtImportService.js';
import { sperreRest, merkeLauf, laufStand } from '../lib/harvestScheduler.js';
/* v2591 · Deckung des Registers fuer die Admin-Ansicht „Register & Ernte" */
import { registerDeckung, zellenListe, KZ_NAME as DECKUNG_KZ } from '../lib/register_deckung.js';
import { q as qMb } from '../lib/db.js';
import { baukosten as msBaukosten, baupreisindex as msBpi } from '../services/BaustatistikService.js';   /* v3172 */
import { sperrenAnfrageliste, ANFRAGE_STATUS, STATUS_NAME, GRUND_NAME as ANFRAGE_GRUND_NAME } from '../lib/sperren_anfragen.js';   /* v3020 */
import { DestatisConnector } from '../connectors/stubConnectors.js';
import { AgsResolver } from '../connectors/AgsResolver.js';
import { flurstueckZurKoordinate, WEG_MANUELL as WEG_FLURSTUECK } from '../lib/flurstueck.js';   /* flurstueck-1 */
import { vorschlag as hinterlandVorschlag } from '../lib/hinterland.js';   /* hinterland-1 */
import { IrwConnector, IRW_EBENEN, ebeneFuer as irwEbeneFuer } from '../connectors/IrwConnector.js';   /* vollgeschosse-feld */
import { satzFuer as irwSatzFuer, geschosseMerkmal as irwGeschosseMerkmal } from '../lib/vergleichswert_irw.js';   /* vollgeschosse-feld */
/* v1846 · fuer POST /wertparameter/zinssatz — der amtliche Zins und die
   RND nach Anlage 2 als LESEROUTE, damit das Haupt-Backend (Jacoby) nicht
   nachbaut, was hier schon steht. */
import { WertParameterService, zinsHerkunft } from '../services/WertParameterService.js';
import { DealPilotObjectMapper } from '../services/DealPilotObjectMapper.js';
import { PotenzialService } from '../services/PotenzialService.js';   /* v2430 */
/* v1968: `rnd as iwRnd` ist raus. Seit v1965 ruft diese Datei die
   Restnutzungsdauer ueber rnd-einheitlich.js; der Name war nur noch
   gebunden, nicht benutzt. `iwGnd` bleibt (Nutzung im Endpunkt
   /wertparameter/zinssatz). */
import { gnd as iwGnd } from '../lib/immowertv.js';
/* v1965: die EINE Ableitung der Restnutzungsdauer. Siehe den Block am
   Endpunkt /wertparameter/zinssatz. */
import { restnutzungsdauerEinheitlich } from '../lib/rnd-einheitlich.js';
import { ZensusConnector } from '../connectors/ZensusConnector.js';
import { GeoapifyConnector } from '../connectors/GeoapifyConnector.js';
import { LocationFinderService } from '../services/LocationFinderService.js';

/* v1096-WPRB · Der Aufloeser und der Registerstand fuer die Abnahme. */
import * as GAA from '../lib/gutachterausschuss.js';
import { tiefeVorab } from '../lib/tiefe_vorab.js';   /* v4630 */
import { registerStand, finde as regFindeLage, lagenFuer as regLagenFuer } from '../lib/ausschuss_register.js';   /* v5880 · Wohnlage */
import { mbDatenumfang } from '../lib/datenumfang.js';   /* v3930 · landing-zahlen-live-1 */
import { beleihungswert as belwCheck, eingabenAusBericht as belwEingaben } from '../lib/beleihungswert.js';   /* v2630 */
import { nebenkostenFuer } from '../lib/nebenkosten/nebenkosten.js';   /* nn6 · Wohnnebenkosten je Gemeinde */
import { rechenwegAnhaengen } from '../lib/erbbaurecht.js';   /* v5340e4 */
import { umfangDerStufe } from '../lib/stufe_umfang.js';   /* v6110 · Stufe 1 und 2 ohne Sachwert, auch beim Lesen */
import { zweiVerfahren, waehle as verfahrenWaehlen } from '../lib/zwei_verfahren.js';   /* v6120 · nur fuehrend und stuetzend */
import crypto from 'node:crypto';   /* stufe3-vorschau-1 */
import { cacheGet, cacheSet } from '../lib/cache.js';   /* stufe3-vorschau-1 */
import { stufenAusBericht, herkunftAusWertParams } from '../lib/stufe3_vorschau.js';   /* stufe3-vorschau-1 */

export const router = express.Router();

/* ── v1096-WPRB · ABNAHME PER BEFEHL, AM LAUFENDEN SERVER ───────────────
 *
 * Diese Auskunft kommt aus DEM Prozess, der das Register haelt — nicht aus
 * einem frisch gestarteten Node, der nur die Saatdatei liest. Der
 * Unterschied ist nicht theoretisch: am 14.08. meldete der Server 1565
 * Saetze und ein Einzelprozess 2150, weil dieser `ladeAusDb()` nie aufruft.
 *
 * Eine Auskunft, die einen anderen Weg nimmt als der Rechenweg, misst sich
 * selbst.
 *
 * Reine Leseauskunft: kein Schreibzugriff, keine Objektdaten, kein
 * Nutzerbezug. Nicht im Proxy des Haupt-Backends eingetragen und deshalb
 * von aussen nicht erreichbar — angefragt wird sie im Container.
 */
router.get('/register/stand', (req, res) => {
  const st = registerStand();
  res.json({
    saetze: st.saetze, herkunft: st.herkunft, gebiete: st.gebiete,
    je_kennzahl: st.je_kennzahl || null,
    aus_db: st.aus_db ?? null, aus_saat: st.aus_saat ?? null,
    ersetzt: st.ersetzt ?? null, laender: st.laender || null,
    gelesen: (st.gelesen || []).map((g) => ({
      datei: String(g.datei).split('/').pop(), saetze: g.saetze })),
    vermisst: (st.vermisst || []).map((v) => String(v.datei).split('/').pop()),
  });
});

/* ── v3930 · landing-zahlen-live-1 · DATENUMFANG FUER DIE LANDING ────────
 *
 * Zaehlungen des Marktbericht-Teils (lib/datenumfang.js): SELECT count auf
 * mb.*, BORIS-Dienste, Abruftakte, Registerstand. Nur Summen, keine Inhalte.
 * Nur im Docker-Netz: das Haupt-Backend fragt sie fuer die oeffentliche
 * Route /api/v1/public/datenumfang. In routes/marktbericht.js des
 * Haupt-Backends steht dieser Weg bewusst NICHT. Zwischenspeicher 6 h. */
router.get('/intern/datenumfang', async (req, res) => {
  try { res.json(await mbDatenumfang(q, { frisch: req.query.frisch === '1' })); }
  catch (e) { res.status(500).json({ error: 'Datenumfang nicht messbar' }); console.log('[datenumfang] ' + e.message); }
});

/* ── v2591 · DECKUNG DES REGISTERS, fuer die Admin-Ansicht ─────────────
 *
 * Abgesichert wie /harvest/status: lesend offen nur im Docker-Netz, von
 * aussen ausschliesslich ueber den Admin-Proxy des Haupt-Backends
 * (/admin/register/deckung, requireAdmin). In routes/marktbericht.js des
 * Haupt-Backends steht dieser Weg bewusst NICHT.
 *
 * Schreibt genau eine Zeile je Tag in mb.register_deckung_lauf (eigene
 * Tabelle, Migration 021) — den Schnappschuss fuer den Verlauf. */
router.get('/register/deckung', async (req, res) => {
  try {
    res.json(await registerDeckung({ q: qMb, laufStand }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/register/deckung/zelle', (req, res) => {
  const land = String(req.query.land || '').toUpperCase();
  const kz = String(req.query.kz || '');
  if (!/^[A-Z]{2}$/.test(land) || !DECKUNG_KZ[kz]) {
    return res.status(400).json({ error: 'land (zwei Buchstaben) und kz ('
      + Object.keys(DECKUNG_KZ).join(', ') + ') erforderlich' });
  }
  try { res.json({ land, kz, ausschuesse: zellenListe(land, kz) }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

/* ── v3020 · ANFRAGEN AN ÄMTER, fuer die Admin-Ansicht ─────────────────
 *
 * Abgesichert wie /register/deckung: nur im Docker-Netz, von aussen
 * ausschliesslich ueber den Admin-Proxy des Haupt-Backends
 * (/admin/register/anfragen, requireAdmin). Die Liste rechnet
 * lib/sperren_anfragen.js — dieselbe Funktion wie
 * tools/sperren-anfrageliste.mjs. Register und Kontaktdatei liegen im
 * Image, deshalb einmal je Prozess. Der Status kommt aus mb.amt_anfragen
 * (Migration 022). Versendet wird nichts. */
let _anfrageCache = null;
router.get('/register/anfragen', async (req, res) => {
  try {
    if (!_anfrageCache) _anfrageCache = sperrenAnfrageliste();
    let status = [];
    let statusFehler = null;
    try { status = await qMb('SELECT schluessel, land, ausschuss, status, angefragt_am::text AS angefragt_am, antwort_am::text AS antwort_am, notiz, geaendert_am, geaendert_von FROM mb.amt_anfragen'); }
    catch (e) { statusFehler = e.message; }
    const jeSchluessel = new Map(status.map((s) => [s.schluessel, s]));
    const ausschuesse = _anfrageCache.ausschuesse.map((a) => {
      const s = jeSchluessel.get(a.schluessel);
      return { ...a, status: s ? { status: s.status, angefragt_am: s.angefragt_am, antwort_am: s.antwort_am,
        notiz: s.notiz, geaendert_am: s.geaendert_am, geaendert_von: s.geaendert_von } : null };
    });
    const bekannt = new Set(ausschuesse.map((a) => a.schluessel));
    res.json({ ..._anfrageCache, ausschuesse, status_fehler: statusFehler,
      verwaist: status.filter((s) => !bekannt.has(s.schluessel)),
      status_werte: ANFRAGE_STATUS, status_name: STATUS_NAME, grund_name: ANFRAGE_GRUND_NAME });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/register/anfragen/status', async (req, res) => {
  const b = req.body || {};
  const schluessel = String(b.schluessel || '').slice(0, 300);
  const status = String(b.status || '');
  const datum = (d) => (d == null || d === '' ? null : (/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : undefined));
  const angefragt = datum(b.angefragt_am);
  const antwort = datum(b.antwort_am);
  if (!/^[A-Z?]{2}:/.test(schluessel) || !ANFRAGE_STATUS.includes(status)
      || angefragt === undefined || antwort === undefined) {
    return res.status(400).json({ error: 'schluessel, status (' + ANFRAGE_STATUS.join(', ')
      + ') und Daten als JJJJ-MM-TT erforderlich' });
  }
  try {
    if (!_anfrageCache) _anfrageCache = sperrenAnfrageliste();
    const a = _anfrageCache.ausschuesse.find((x) => x.schluessel === schluessel);
    if (!a) return res.status(404).json({ error: 'Ausschuss nicht in der Anfrageliste' });
    const rows = await qMb(
      `INSERT INTO mb.amt_anfragen (schluessel, land, ausschuss, status, angefragt_am, antwort_am, notiz, geaendert_am, geaendert_von)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now(), $8)
       ON CONFLICT (schluessel) DO UPDATE SET status = EXCLUDED.status, angefragt_am = EXCLUDED.angefragt_am,
         antwort_am = EXCLUDED.antwort_am, notiz = EXCLUDED.notiz, geaendert_am = now(),
         geaendert_von = EXCLUDED.geaendert_von, ausschuss = EXCLUDED.ausschuss
       RETURNING schluessel, status, angefragt_am::text AS angefragt_am, antwort_am::text AS antwort_am, notiz, geaendert_am, geaendert_von`,
      [schluessel, a.land, a.ausschuss, status, angefragt, antwort,
       b.notiz == null ? null : String(b.notiz).slice(0, 4000), b.von == null ? null : String(b.von).slice(0, 200)]);
    res.json({ ok: true, status: rows[0] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* v4630 · Welche Tiefe die Wertermittlung fuer einen Ort hat, VOR dem Kauf (lib/tiefe_vorab.js).
 *   /tiefe-vorab?plz=32052&ort=Herford&objektart=mfh&wfl=420&baujahr=1965&strasse=1
 * strasse ist nur ein Merker (vorhanden ja/nein), die Anschrift selbst geht nicht mit. Nur lesend. */
router.get('/tiefe-vorab', async (req, res) => {
  try {
    const n = (v) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : null; };
    res.json(await tiefeVorab({ plz: String(req.query.plz || '').slice(0, 5), ort: String(req.query.ort || '').slice(0, 60),
      objektart: String(req.query.objektart || '').slice(0, 30), wfl: n(req.query.wfl), baujahr: n(req.query.baujahr),
      anzahl_we: n(req.query.we), strasse: req.query.strasse === '1' ? 'vorhanden' : null }));
  } catch (e) { res.status(500).json({ error: 'Vorabprüfung nicht möglich' }); console.log('[tiefe-vorab] ' + e.message); }
});

/**
 * Eine Adresse gegen das Register fragen — genau so, wie der Bericht es tut.
 *
 *   /register/probe?ags=06414000&kennzahl=liegenschaftszinssatz&zweig=efh
 *   /register/probe?ags=12054&kennzahl=sachwertfaktor&objektart=Einfamilienhaus&sachwert=300000
 *
 * Ohne Treffer kommt der GRUND zurueck, nicht ein leeres Objekt. „kein
 * Ausschuss hinterlegt" ist eine Aussage und muss als solche lesbar sein —
 * sie ist der wichtigste Abnahmefall ueberhaupt.
 */
router.get('/register/probe', (req, res) => {
  const { ags, kennzahl = 'liegenschaftszinssatz', zweig, objektart } = req.query;
  if (!ags || !/^\d{5}(\d{3})?$/.test(String(ags))) {
    return res.status(400).json({ fehler:
      'ags fehlt oder ist kein 5- oder 8-stelliger Gemeindeschluessel' });
  }
  const zahl = (v) => (v == null || v === '' ? undefined : Number(v));
  const arg = { ags: String(ags), zweig, objektart,
    sachwert: zahl(req.query.sachwert), brw: zahl(req.query.brw),
    rnd: zahl(req.query.rnd), bgf: zahl(req.query.bgf),
    flaeche: zahl(req.query.flaeche), wfl: zahl(req.query.wfl),
    baujahr: zahl(req.query.baujahr),
    /* gemarkung-1 · 07.12.2026 · Gemarkung fuer Saetze mit Gemarkungs-Geltungsbereich (Feld „Gemarkung“) */
    gemarkung: req.query.gemarkung ? String(req.query.gemarkung).slice(0, 80) : undefined,
    gemarkungsnr: req.query.gemarkungsnr ? String(req.query.gemarkungsnr).slice(0, 12) : undefined,
    gemarkung_herkunft: req.query.gemarkung ? 'eigene Angabe' : undefined };

  const zugang = {
    liegenschaftszinssatz: GAA.liegenschaftszinssatz,
    sachwertfaktor: GAA.sachwertfaktor,
    bodenpreisniveau: GAA.bodenpreisniveau,
    vergleichsfaktor: GAA.vergleichsfaktor,
    bodenpreisindex: GAA.bodenpreisindex,
    /* v7220 · amtliche Durchschnittspreise je Baujahrsklasse (Grundstücksmarktdaten NRW), für den Connector (wohnung_bewerten).
       art: we (Wohnungseigentum), efh, … wie die Quelle; ohne art alle Arten. Nur lesen, kein Kontingent. */
    durchschnittspreis: (a) => GAA.durchschnittspreis({ ags: a.ags, art: req.query.art ? String(req.query.art).slice(0, 20) : undefined, baujahr: a.baujahr }),
  }[String(kennzahl)];
  if (!zugang) {
    return res.status(400).json({ fehler: `kennzahl '${kennzahl}' unbekannt`,
      bekannt: ['liegenschaftszinssatz', 'sachwertfaktor', 'bodenpreisniveau',
                'vergleichsfaktor', 'bodenpreisindex', 'durchschnittspreis'] });
  }
  let r;
  try { r = zugang(arg); } catch (e) {
    return res.status(500).json({ fehler: e.message });
  }
  res.json({ ags: String(ags), kennzahl: String(kennzahl),
             zustaendig: GAA.zustaendig ? (GAA.zustaendig(String(ags)) || null) : null,
             ergebnis: r });
});

/* ═══ vollgeschosse-feld · 07.12.2026 · POST /irw/geschosse ══════════════════
 * Body: { object } wie /wertparameter/zinssatz. NUR LESEN, kein Bericht, kein Kontingent.
 * Fragt fuer ein HAUS (EFH, ZFH, DHH, RH) denselben Weg wie der Bericht (Adresse -> Koordinaten ->
 * Immobilienrichtwert-Zone -> Registersatz des Ausschusses, ReportOrchestrator v2660) und meldet,
 * ob dessen Modell ein Merkmal „Geschosse“ fuehrt und wie es zaehlt (lib/vergleichswert_irw.js
 * geschosseMerkmal). Daran haengt im Reiter Objekt die Zeile unter „Anzahl Etagen“: sie erscheint
 * nur, wo das Modell sie braucht (wie Gemarkung, Wohnlage). Ausserhalb NRW gibt es keine IRW. */
router.post('/irw/geschosse', async (req, res) => {
  try {
    const obj = (req.body && req.body.object) || {};
    const m = DealPilotObjectMapper.reportInput(obj);
    const d = (obj && obj.data) || obj;
    const art = String(d.objart || d.objektart || '').toUpperCase();
    if (['EFH', 'ZFH', 'DHH', 'RH'].indexOf(art) < 0) return res.json({ noetig: false, grund: 'kein_haus' });
    const plz = String(d.plz || '').trim();
    if (!/^\d{5}$/.test(plz)) return res.json({ noetig: false, grund: 'plz_fehlt' });
    const agsInfo = await AgsResolver.fromPostcode(plz).catch(() => null);
    const ags = String((agsInfo && agsInfo.kreis_ags) || '');
    if (ags && !/^05/.test(ags)) return res.json({ noetig: false, grund: 'ausserhalb_nrw' });
    if (!m.address) return res.json({ noetig: false, grund: 'adresse_fehlt' });
    const geo = await GeocodingService.geocode(m.address).catch(() => null);
    if (!geo || geo.lat == null || geo.lon == null) return res.json({ noetig: false, grund: 'nicht_geokodierbar' });
    const oa = m.property_subtype || m.property_type;
    let irw = await IrwConnector.hole({ lat: Number(geo.lat), lon: Number(geo.lon), objektart: oa, anzahlWe: m.units });
    if (irw && !irw.verfuegbar && irw.grund === 'kein_treffer' && irwEbeneFuer(oa, m.units) === IRW_EBENEN.reihen_doppelhaeuser) {
      const i18 = await IrwConnector.hole({ lat: Number(geo.lat), lon: Number(geo.lon), objektart: oa, anzahlWe: m.units, ebene: IRW_EBENEN.ein_zweifamilienhaeuser });
      if (i18 && i18.verfuegbar) irw = i18;
    }
    if (!irw || !irw.verfuegbar) return res.json({ noetig: false, grund: 'kein_irw' });
    const roh = irw.roh || {};
    const satz = irwSatzFuer({ gasl: irw.gasl || roh.GASL, teilmarkt: Number(irw.teilmarkt_code || roh.TEILMA),
      jahrgang: irw.stichtag ? Number(String(irw.stichtag).slice(-4)) : null });
    const gm = irwGeschosseMerkmal(satz, { nhk_typ: m.nhk_typ || null });
    if (!gm) return res.json({ noetig: false, grund: satz ? 'merkmal_nicht_im_modell' : 'kein_satz', gasl: irw.gasl || roh.GASL || null });
    res.json(Object.assign({ noetig: true, zone: irw.zonennummer || null }, gm));
  } catch (e) {
    res.status(500).json({ noetig: false, grund: 'fehler', message: e.message });
  }
});

router.get('/health', async (req, res) => {
  let db = false;
  try { db = await ping(); } catch {}
  res.json({
    ok: true,
    db,
    geoapify: geoEnabled(),
    ai_mode: cfg.ai.mode,
    ai_enabled: aiEnabled(),
    market_source: cfg.market.source,
    geomap: geomapEnabled(),
    boris: true,
    boris_laender: BorisConnector.status(),
    destatis: destatisEnabled(),
    load: limiterStats(),
  });
});

// GET /boris?lat=&lon=&year=&brw= — isolierter Bodenrichtwert-Test (Multi-Land + Fallback).
// brw = manueller DealPilot-Wert (optional) zum Test des Fallbacks.
router.get('/boris', async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lon = parseFloat(req.query.lon);
  const year = req.query.year ? parseInt(req.query.year, 10) : undefined;
  const manualBrw = req.query.brw != null ? req.query.brw : undefined;
  /* v1388-WLAND: optionales Bundeslandkuerzel. Ohne Angabe verhaelt sich
     der Endpunkt exakt wie bisher - der Marktbericht schickt es nicht. */
  const land = req.query.land ? String(req.query.land).toUpperCase() : undefined;
  if (isNaN(lat) || isNaN(lon)) {
    return res.status(400).json({ error: 'lat und lon erforderlich, z.B. /boris?lat=52.3186&lon=8.671' });
  }
  try {
    const result = await BorisConnector.landValue({ lat, lon, year, manualBrw, land });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /boris/probe?lat=&lon= — Diagnose: echte Layer-Liste + Layer/Format-Matrix (welche Kombi liefert Daten).
router.get('/boris/probe', async (req, res) => {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: 'lat und lon erforderlich' });
  try { res.json(await BorisConnector.probe(lat, lon)); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /boris/verify-all — testet jedes hinterlegte Land-WMS vom Server aus (welche liefern echte Werte).
router.get('/boris/verify-all', async (req, res) => {
  try { res.json(await BorisConnector.verifyAll()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /boris/coverage — Abdeckungsuebersicht aller Bundeslaender (live / vorbereitet / manuell).
/* WADM-1 · Ernte-Endpunkte fuer das Admin. Lesend offen im Docker-Netz,
 * der Zugriff von aussen laeuft ueber den Admin-Proxy mit Token. */
router.get('/harvest/status', async (req, res) => {
  try {
    const s = await HarvestService.status();
    const q = await qMb(`SELECT s.id, s.name, s.bundesland, s.zugang, s.portal_url, s.notiz,
             s.letzter_check, s.letzter_fund, s.status,
             (SELECT count(*)::int FROM mb.gaa_documents d WHERE d.source_id = s.id) AS dokumente
        FROM mb.gaa_sources s ORDER BY s.bundesland, s.name`);
    /* v1042-WNAM-1 · Klartextnamen mitliefern. Reine Anzeigehilfe —
     * kein Rechenweg haengt daran, und was fehlt, bleibt eine Nummer. */
    const nm = await qMb('SELECT ags, name, ebene FROM mb.ags_namen');
    const w = await qMb(`SELECT ags, objektart, typ, wert, einheit, qualitaet, stichtag, quelle_text
        FROM mb.wert_parameter
       WHERE (gueltig_bis IS NULL OR gueltig_bis >= CURRENT_DATE)
       ORDER BY qualitaet, ags LIMIT 300`);
    res.json({ parameter: s.parameter, dokumente: s.dokumente,
               /* v1041 · q() liefert die ZEILEN direkt (db.js gibt res.rows
                * zurueck). Mit .rows kam hier immer [] an — der Reiter war
                * nicht leer, er war blind. Gegenprobe: HarvestService.js
                * traegt denselben Befund seit v1031. */
               quellen: q || [], werte: w || [],
               namen: (nm || []).reduce((a, r) => { a[r.ags] = r.name; return a; }, {}) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/harvest/discover', async (req, res) => {
  try {
    const b = req.body || {};
    const id = b.source_id ? String(b.source_id) : null;
    if (id) {
      const rest = sperreRest(id);
      if (rest) return res.json({ eingereiht: false, gesperrt: rest });
      merkeLauf(id);
    }
    /* Nicht auf das Ergebnis warten — die Discovery laeuft mit einem Abruf
     * je Sekunde und darf die Oberflaeche nicht blockieren. */
    HarvestService.discover({ limit: id ? 1 : 12, quelleId: id }).catch(() => {});
    res.json({ eingereiht: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* WIMP-1 · Bericht auslesen. Liefert eine Vorschlagsliste, schreibt nichts. */
router.post('/harvest/import', async (req, res) => {
  try { res.json(await MarktberichtImportService.lesen(req.body || {})); }
  catch (e) { res.status(400).json({ ok: false, grund: e.message }); }
});

/* WIMP-2 · Bestaetigte Vorschlaege uebernehmen — als Stufe A. */
router.post('/harvest/uebernehmen', async (req, res) => {
  try { res.json(await MarktberichtImportService.uebernehmen(req.body || {})); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/harvest/wert', async (req, res) => {
  try { res.json(await HarvestService.wertEintragen(req.body || {})); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

router.get('/boris/coverage', (req, res) => {
  const list = BorisConnector.status();
  const sum = { live: 0, vorbereitet: 0, manuell: 0 };
  for (const a of list) {
    if (a.enabled) sum.live++;
    else if (a.restricted) sum.manuell++;
    else sum.vorbereitet++;
  }
  res.json({
    hinweis: 'Kern-Bericht (Markt/Lage/Makro/KI) ist bundesweit. Nur der amtliche Bodenrichtwert ist landesabhaengig; ueberall gibt es den manuellen BRW-Fallback.',
    zusammenfassung: sum, laender: list,
  });
});

// GET /geomap/balance — Guthaben in EUR netto
router.get('/geomap/balance', async (req, res) => {
  if (!geomapEnabled()) return res.status(400).json({ error: 'GeoMap nicht konfiguriert (GEOMAP_TOKEN fehlt)' });
  const bal = await GeoMapConnector.getBalance();
  res.json({ amountEuroNetto: bal });
});

// POST /import/geomap — echte GeoMap-Angebote für einen Standort holen + cachen
// Body: { lat, lon, radiusKm?, maxDetails?, force? }  ODER { address, ... }
router.post('/import/geomap', async (req, res) => {
  try {
    let { lat, lon, radiusKm, maxDetails, force, address } = req.body || {};
    if ((lat == null || lon == null) && address) {
      const g = await GeocodingService.geocode(address);
      if (!g) return res.status(422).json({ error: 'Adresse nicht geokodierbar' });
      lat = g.lat; lon = g.lon;
    }
    console.log(`[import] geomap: lat=${lat} lon=${lon} radius=${radiusKm || cfg.geomap.radiusKm}km`);
    const out = await GeoMapImportService.importLocation({
      lat: Number(lat), lon: Number(lon),
      radiusKm: radiusKm ? Number(radiusKm) : undefined,
      maxDetails: maxDetails ? Number(maxDetails) : undefined,
      force: !!force,
    });
    console.log(`[import] geomap fertig:`, JSON.stringify(out));
    res.json(out);
  } catch (e) {
    console.error('[import] geomap FEHLER:', e.message);
    res.status(e.status || 500).json({ error: e.message });
  }
});

// Speichert das vollstaendige Ergebnis als Fixture (key='last' + object_key) fuer kostenlosen Replay.
let _fixturesReady = null;
async function ensureFixtures() {
  if (_fixturesReady) return _fixturesReady;
  _fixturesReady = (async () => {
    await q('CREATE SCHEMA IF NOT EXISTS mb');
    await q(`CREATE TABLE IF NOT EXISTS mb.report_fixtures (
      key TEXT PRIMARY KEY, address TEXT, result JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT now())`);
  })().catch((e) => { _fixturesReady = null; console.error('[fixtures] ensure failed:', e.message); throw e; });
  return _fixturesReady;
}
/* v1601 · Die Nutzerkennung steht je nach Weg woanders:
     /reports/generate         -> body.user_id
     /reports/generate-stream  -> body.user_id
     /reports/from-dealpilot   -> body.overrides.user_id
   Der Proxy setzt sie IMMER aus dem Token, nie aus dem Browser
   (backend/src/routes/marktbericht.js:365, :374, :529-530). Wer hier
   raet statt alle drei Stellen zu lesen, speichert nichts mehr - und
   merkt es erst, wenn ein Replay ins Leere laeuft. */
/* v1610 · HIER STAND parseInt - UND DAS IST AUF PRODUKTION IMMER NaN.

   Gemessen am 25.09.2026 auf Prod: users.id ist dort eine UUID
   (f214ade7-3f96-...), auf Staging eine Zahl. parseInt('f214ade7-...')
   ergibt NaN, also wurde jede Anfrage mit "user_id erforderlich"
   abgewiesen.

   Das ist KEIN Fehler dieses Fixes: /marktbericht/objects und
   /objects/history scheitern auf Prod genauso, und die tragen das
   parseInt seit v942. Die nutzerbezogenen Marktbericht-Wege waren auf
   Produktion nie benutzbar - es ist nur niemandem aufgefallen, weil
   eine leere Liste wie "noch nichts da" aussieht.

   Fuer die Fixtures loest sich das ohne Datenbank-Eingriff: ihr
   Schluessel ist TEXT, die Kennung wandert als Zeichenkette hinein.
   Die Tabellen market_reports und object_snapshots fuehren user_id
   dagegen als INTEGER - dort braucht es eine Migration, und die
   gehoert Marcel vorgelegt, nicht nebenbei gemacht.

   Die Kennung wird nur noch auf Unbedenklichkeit geprueft, nicht auf
   Zahligkeit: sie geht in einen Schluessel, nicht in eine Rechnung. */
function _uidAus(req) {
  const b = req.body || {};
  const o = b.overrides || {};
  const v = req.query.user_id || b.user_id || o.user_id;
  const s = String(v == null ? '' : v).trim();
  if (!s || s === 'undefined' || s === 'null') return '';
  /* Was im Schluessel landet, darf ihn nicht sprengen: Ziffern,
     Buchstaben und Bindestriche decken Zahl und UUID ab. */
  if (!/^[A-Za-z0-9-]{1,64}$/.test(s)) return '';
  return s;
}

/* v1601 · uid ist jetzt Pflicht. Ohne sie wird NICHTS gespeichert -
   ein Bericht ohne Eigentuemer waere genau die globale Zeile, die das
   Leck war. */
async function saveFixture(out, uid) {
  if (!uid) { console.warn('[fixture] ohne user_id - nicht gespeichert'); return; }
  try {
    await ensureFixtures();
    const addr = (out && out.data && out.data.address && out.data.address.formatted)
      || (out && out.data && out.data.ref && out.data.ref.address) || null;
    /* v1601 · Der Schluessel traegt die Nutzerkennung. Vorher hiess er
       schlicht 'last' - fuer ALLE Nutzer derselbe, jeder Bericht
       ueberschrieb den vorigen, und jeder konnte ihn lesen. */
    const keys = [...new Set([
      'last:' + uid,
      (out && out.object_key) ? (uid + ':' + out.object_key) : null
    ].filter(Boolean))];
    for (const k of keys) {
      await q(`INSERT INTO mb.report_fixtures (key,address,result) VALUES ($1,$2,$3)
               ON CONFLICT (key) DO UPDATE SET address=$2, result=$3, created_at=now()`,
        [k, addr, JSON.stringify(out)]);
    }
  } catch (e) { console.error('[fixture] save failed:', e.message); }
}

// POST /reports/generate  — Hauptendpoint
router.post('/reports/generate', async (req, res) => {
  console.log('[req] POST /reports/generate  address=', (req.body && req.body.address) || '(keine)');
  try {
    const out = await runLimited(() => ReportOrchestrator.generate(req.body || {}));
    console.log(`[req] /reports/generate OK in ${out.took_ms}ms (ai_mode=${out.ai_mode})`);
    res.json(out);
    saveFixture(out, _uidAus(req));
  } catch (e) {
    console.error('[req] /reports/generate FEHLER:', e.message);
    res.status(e.status || 500).json({ error: e.message });
  }
});

/* v3940 · POST /reports/einzelcheck — Einzel-Check der Landing (Besucher ohne Konto, nur vom
   Haupt-Backend: services/einzelcheck.js). Derselbe Rechenweg wie /reports/generate, aber
   OHNE ABLAGE: kein Eintrag in mb.addresses/properties/market_reports/object_snapshots, kein
   saveFixture, keine Anschrift im Protokoll.
   v3941 · Stufe 2 (Erweiterte Marktpreisindikation, mit KI-Text wie in der App), Marcel 20.11.2026
   „Stufe 2 würde reichen“. Hier hoechstens 2: Boden-, Ertrags- und Sachwert verwirft der Orchestrator
   unter Stufe 3 (cross_check nicht_im_umfang) - auch wenn ein Aufrufer 3 schickt.
   v3944 · dazu NUR die ortsuebliche Vergleichsmiete aus dem Quercheck (opts.vergleichsmiete,
   lib/vergleichsmiete_auszug.js), Marcel 22.11.2026 „Vergleichsmieten angeben“. Antwortfeld
   `vergleichsmiete` neben `data`, nicht im Payload.
   v3946 · hoechstens Stufe 3: Boden-, Ertrags-, Sach- und Vergleichswert kommen mit, der Haupt-Dienst nimmt sie
   nur ueber seine Weissliste (services/einzelcheck.js wertAus). */
router.post('/reports/einzelcheck', async (req, res) => {
  try {
    const b = Object.assign({}, req.body || {});
    delete b.user_id; delete b.external_ref; delete b.object_label;
    /* v3946 · Stufe 3 (Wertermittlung), Marcel 22.11.2026 „wir machen einfach eine Stufe drei“. Weiter ohne Ablage. */
    b.wert_stufe = Math.min(3, Math.max(1, Math.round(Number(b.wert_stufe) || 3)));
    const hc = (b.hauscheck && typeof b.hauscheck === 'object') ? b.hauscheck : null; delete b.hauscheck;
    const out = await runLimited(() => ReportOrchestrator.generate(b, { ohneAblage: true, vergleichsmiete: true }));
    /* v5130 KK6 · Haus-Check (Eigennutzer): indikativer Beleihungswert nach § 4 Abs. 2 (eigennutzung) aus dem
       Quercheck dieses Laufs und das Umfeld an den Koordinaten des Laufs. Weiter ohne Ablage. */
    if (hc) {
      const cc = out && out.data && out.data.cross_check;
      try {
        const ein = cc ? belwEingaben(cc, { objektart: String(hc.objektart || '').toLowerCase(), darlehen: Number(hc.darlehen) > 0 ? Number(hc.darlehen) : null, eigennutzung: true }) : null;
        out.beleihungswert = ein ? belwCheck(ein, (hc.parameter && typeof hc.parameter === 'object') ? hc.parameter : {}) : { verfuegbar: false, grund: 'ohne_wert' };
      } catch (e) { out.beleihungswert = { verfuegbar: false, grund: 'fehler' }; }
      const a = (out && out.data && out.data.address) || {};
      try { out.umfeld = (Number.isFinite(Number(a.lat)) && Number.isFinite(Number(a.lon))) ? await UmfeldService.analyze(Number(a.lat), Number(a.lon)) : { ok: false, grund: 'ohne_koordinaten' }; }
      catch (e) { out.umfeld = { ok: false, grund: 'fehler' }; }
    }
    console.log(`[req] /reports/einzelcheck OK in ${out.took_ms}ms (ohne Ablage)${hc ? ' · Haus-Check' : ''}`);
    res.json(out);
  } catch (e) {
    console.error('[req] /reports/einzelcheck FEHLER:', e.message);
    res.status(e.status || 500).json({ error: e.message });
  }
});

// POST /reports/generate-stream — wie /reports/generate, aber STREAMT den Fortschritt.
// Antwort = NDJSON (eine JSON-Zeile pro Ereignis):
//   {"type":"step","msg":"...","t":...}   Fortschritts-Schritt
//   {"type":"done","result":{...}}         fertiger Bericht (gleiches Objekt wie /generate)
//   {"type":"error","error":"..."}         Fehler
// Frontend liest den Body als Stream und zeigt Live-Fortschritt statt 3-Min-Stillstand.
router.post('/reports/generate-stream', async (req, res) => {
  console.log('[req] POST /reports/generate-stream  address=', (req.body && req.body.address) || '(keine)');
  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no', // Proxy-Puffer aus (falls je hinter Caddy)
    Connection: 'keep-alive',
  });
  const send = (obj) => { try { res.write(JSON.stringify(obj) + '\n'); } catch {} };
  const onStep = (msg) => send({ type: 'step', msg, t: Date.now() });
  onStep('Anfrage angenommen…');
  /* v2174 · Lasttest 13.10.2026: ab dem 7. gleichzeitigen Bericht wartet
     man (REPORT_CONCURRENCY 6) - bis zu 37 s ohne jedes Zeichen. Jetzt
     sagt der Stream den Platz in der Schlange. */
  try {
    const ls = limiterStats();
    if (ls.active >= ls.max) onStep('Warteschlange: Platz ' + (ls.waiting + 1));
  } catch {}
  try {
    const out = await runLimited(() => ReportOrchestrator.generate(req.body || {}, { onStep }));
    console.log(`[req] /reports/generate-stream OK in ${out.took_ms}ms (ai_mode=${out.ai_mode})`);
    send({ type: 'done', result: out });
    res.end();
    saveFixture(out, _uidAus(req));
  } catch (e) {
    console.error('[req] /reports/generate-stream FEHLER:', e.message);
    send({ type: 'error', error: e.message || 'Fehler' });
    res.end();
  }
});

// GET /static-map?lat=&lon=&zoom= — Objektkarte (Geoapify/OSM) als PNG. Proxy: Key bleibt serverseitig.
router.get('/static-map', async (req, res) => {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  const zoom = req.query.zoom ? parseInt(req.query.zoom, 10) : 16;
  if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: 'lat und lon erforderlich' });
  // Style-Whitelist (Cover nutzt dark-matter-yellow-roads = gold auf schwarz bzw. positron = hell).
  const ALLOWED = ['osm-bright', 'osm-bright-grey', 'positron', 'klokantech-basic',
    'dark-matter', 'dark-matter-brown', 'dark-matter-yellow-roads'];
  const style = ALLOWED.includes(req.query.style) ? req.query.style : 'osm-bright';
  const width = Math.min(4096, Math.max(200, parseInt(req.query.width, 10) || 880));
  const height = Math.min(4096, Math.max(200, parseInt(req.query.height, 10) || 420));
  const marker = req.query.marker !== '0';
  const url = GeoapifyConnector.staticMapUrl({ lat, lon, zoom, style, width, height, marker });
  if (!url) return res.status(503).json({ error: 'Geoapify nicht konfiguriert' });
  try {
    const r = await fetch(url);
    if (!r.ok) return res.status(502).json({ error: 'Static-Map-Fehler ' + r.status });
    const buf = Buffer.from(await r.arrayBuffer());
    res.set('Content-Type', r.headers.get('content-type') || 'image/png');
    res.set('Cache-Control', 'public, max-age=86400'); // 1 Tag cachen (Lizenz erlaubt es)
    res.send(buf);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /streetview?lat&lon — Google Street View Static (env-gated via GOOGLE_MAPS_KEY).
// Key bleibt serverseitig; ohne Key 503 -> Frontend faellt auf /static-map zurueck.
// Bilder werden NICHT persistiert (Google-Lizenz: nur pano_ID darf gecacht werden).
router.get('/streetview', async (req, res) => {
  const key = process.env.GOOGLE_MAPS_KEY;
  if (!key) return res.status(503).json({ error: 'Street View nicht konfiguriert (GOOGLE_MAPS_KEY fehlt)' });
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: 'lat und lon erforderlich' });
  const w = Math.min(640, Math.max(200, parseInt(req.query.width, 10) || 640));
  const h = Math.min(640, Math.max(150, parseInt(req.query.height, 10) || 400));
  const fov = Math.min(120, Math.max(30, parseInt(req.query.fov, 10) || 82));
  const loc = lat + ',' + lon;
  try {
    const meta = await fetch('https://maps.googleapis.com/maps/api/streetview/metadata?location=' + loc + '&source=outdoor&key=' + key);
    const mj = await meta.json();
    if (!mj || mj.status !== 'OK') return res.status(404).json({ error: 'Kein Street View an diesem Standort', status: mj && mj.status });
    const img = await fetch('https://maps.googleapis.com/maps/api/streetview?size=' + w + 'x' + h + '&location=' + loc + '&fov=' + fov + '&source=outdoor&return_error_code=true&key=' + key);
    if (!img.ok) return res.status(502).json({ error: 'Street-View-Fehler ' + img.status });
    const buf = Buffer.from(await img.arrayBuffer());
    res.set('Content-Type', img.headers.get('content-type') || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=3600');
    res.set('X-SV-Pano', mj.pano_id || '');
    res.send(buf);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /isoline?lat&lon&minutes&mode — Erreichbarkeits-Polygon (Geoapify Isoline) als GeoJSON.
router.get('/isoline', async (req, res) => {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: 'lat und lon erforderlich' });
  if (!cfg.geoapify || !cfg.geoapify.key) return res.status(503).json({ error: 'Geoapify nicht konfiguriert' });
  const minutes = Math.min(45, Math.max(3, parseInt(req.query.minutes, 10) || 10));
  const allowed = ['walk', 'drive', 'bicycle', 'transit', 'approximated_transit'];
  const mode = allowed.includes(req.query.mode) ? req.query.mode : 'walk';
  const url = 'https://api.geoapify.com/v1/isoline?lat=' + lat + '&lon=' + lon
    + '&type=time&mode=' + mode + '&range=' + (minutes * 60) + '&apiKey=' + cfg.geoapify.key;
  try {
    const r = await fetch(url);
    if (!r.ok) return res.status(502).json({ error: 'Isoline-Fehler ' + r.status });
    const gj = await r.json();
    res.set('Cache-Control', 'public, max-age=86400');
    res.json(gj);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /geocode/autocomplete?text=[&type=street|postcode&limit=n] — Adress-/Standortsuche
// (Key bleibt serverseitig). v1270: type/limit durchgereicht, damit das
// Objekt-Tab der Haupt-App gezielt Strassen bzw. den Ort zur PLZ bekommt.
router.get('/geocode/autocomplete', async (req, res) => {
  try {
    const text = String(req.query.text || '').trim();
    /* v1270b: mit Koordinaten reichen 2 Zeichen - der Ortsbezug kommt dann
       aus dem Kreis, nicht aus dem Text. */
    const minLen = (req.query.lat && req.query.lon) ? 2 : 3;
    if (text.length < minLen) return res.json({ results: [] });
    const results = await GeoapifyConnector.autocomplete(text, {
      type: req.query.type, limit: req.query.limit,
      lat: req.query.lat, lon: req.query.lon, radius: req.query.radius
    });
    res.json({ results });
  } catch (e) { res.json({ results: [], error: e.message }); }
});

// Standort-Finder: Absichten + Regionen
router.get('/location-finder/meta', (req, res) => {
  res.json(LocationFinderService.meta());
});
// Standort-Finder: ranken nach Absicht + Region
router.post('/location-finder', async (req, res) => {
  try {
    const { intent, region } = req.body || {};
    if (!intent) return res.status(400).json({ error: 'intent erforderlich' });
    const out = await LocationFinderService.run(intent, region || 'owl');
    res.json(out);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /objects — Liste aller Objekte (gruppiert) mit dem jeweils neuesten Snapshot.
router.get('/objects', async (req, res) => {
  /* v942-userbind: user_id kommt vom DealPilot-Proxy (nie vom Browser). Ohne -> 400. */
  /* v1769: war parseInt(). users.id ist eine UUID — parseInt stuempelt
     sie zu ihrem Ziffernpraefix oder zu NaN, und dann sucht die Abfrage
     eine Zahl, die in der Spalte nicht steht. _uidAus() prueft auf
     Unbedenklichkeit statt auf Zahligkeit und ist seit v1601 gebaut —
     an diesen fuenf Stellen wurde es nur nicht gerufen. */
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  try {
    const r = await q(
      `SELECT DISTINCT ON (object_key) object_key, external_ref, object_label, address, property_type,
              living_area, build_year, market_value, deal_score, created_at,
              (SELECT count(*) FROM mb.object_snapshots s2
                WHERE s2.object_key = s1.object_key AND s2.user_id = s1.user_id) AS snapshots
         FROM mb.object_snapshots s1
        WHERE s1.user_id = $1
        ORDER BY object_key, created_at DESC`,
      [uid]
    );
    res.json({ objects: r });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ══ v2630 · INDIKATIVER BELEIHUNGSWERT-CHECK (BelWertV) ═══════════════════
   Marcel 21.10.2026 (E8): im Bank-Export, getrennt vom Verkehrswert, nie als
   Gutachten. Gerechnet wird aus dem GESPEICHERTEN Bericht - kein neuer Abruf,
   keine Kosten: neuester Stand des Objekts (external_ref) mit Ertrags- oder
   Sachwert, daraus lib/beleihungswert.js. Die Marktparameter (Mindestzins der
   BaFin, Rendite der Bundesanleihe) kommen aus dem Aufrufer (frontend
   config.js), der Kern liest keine Einstellungen.
   POST { user_id, refs: [external_ref, ...], darlehen: { ref: eur }, parameter } */
router.post('/beleihungswert', async (req, res) => {
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  const b = req.body || {};
  /* v6850 · Marcel 08.12.2026 („Geben wir den BelWertV jetzt auch an?“): der Profi-Bericht zeigt den
     Beleihungswert zu GENAU dem Bericht, den er druckt. POST { user_id, report_id, parameter } liest diesen
     einen gespeicherten Bericht (nur der Besitzer, wie /reports/one) und rechnet daraus. Kein Abruf, keine Kosten. */
  const rid = parseInt(b.report_id, 10);
  if (rid > 0) {
    try {
      const r = await q1('SELECT id, created_at, payload FROM mb.market_reports WHERE id = $1 AND user_id = $2', [rid, uid]);
      if (!r) return res.status(404).json({ error: 'kein Bericht (id=' + rid + ')' });
      let data = r.payload;
      if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { data = null; } }
      const cc = data && data.cross_check;
      if (!cc || cc.nicht_im_umfang) return res.json({ bericht: { verfuegbar: false, grund: 'keine Wertermittlung (Stufe 3) in diesem Bericht' } });
      /* v6950 · Eigennutzung aus dem Bericht (ref.usage_type, Mapper aus `nutzungsart`): bis hier rechnete der Profi-Bericht
         ein selbst genutztes Haus über die fiktive Miete und den Mindestzins (Habighorst 17, Bericht 704: 150.000 € =
         35 % des Verkehrswerts), der Haus-Check desselben Objekts dagegen nach § 4 Abs. 2 (v5130). */
      const ein = belwEingaben(cc, { objektart: (data.ref && data.ref.property_type) || null,
        eigennutzung: !!(data.ref && data.ref.usage_type === 'eigennutzung'),
        /* v7100 · bleibt der Erbbauzins nach einer Versteigerung bestehen? Die Angabe am Objekt (body) geht vor der des Berichts,
           aeltere Berichte kennen sie nicht. Erlaubt nur ja / nein, alles andere = unbekannt (Kern zeigt dann beide Werte). */
        erbbauzins_bestehen_bleibt: b.erbbauzins_bestehen_bleibt || (data.ref && data.ref.erbbauzins_bestehen_bleibt) || null });
      const erg = ein ? belwCheck(ein, b.parameter || {}) : { verfuegbar: false, grund: 'ohne_wert' };
      erg.bericht = { report_id: r.id, created_at: r.created_at };
      return res.json({ bericht: erg, stand: new Date().toISOString().slice(0, 10) });
    } catch (e) { return res.status(500).json({ error: e.message }); }
  }
  const refs = (Array.isArray(b.refs) ? b.refs : [b.ref]).filter((r) => r && /^[A-Za-z0-9_.:-]{1,80}$/.test(String(r))).slice(0, 60);
  if (!refs.length) return res.status(400).json({ error: 'refs erforderlich' });
  const darl = (b.darlehen && typeof b.darlehen === 'object') ? b.darlehen : {};
  try {
    /* Die Bedingung steht hier, nicht im SQL-Text: neuester Stand je Objekt,
       der einen Ertragswert ODER Sachwert traegt. */
    const rows = await q(
      'SELECT DISTINCT ON (external_ref) external_ref, report_id, created_at, address, property_type,'
      + " data->'cross_check' AS cc, data->'ref'->>'usage_type' AS usage_type, data->'ref'->>'erbbauzins_bestehen_bleibt' AS ezb"
      + ' FROM mb.object_snapshots'
      + ' WHERE user_id = $1 AND external_ref = ANY($2)'
      + " AND ((data->'cross_check'->'ertragswert'->>'value_eur') IS NOT NULL OR (data->'cross_check'->'sachwert'->>'value_eur') IS NOT NULL"
      /* v6120 · das nicht ausgewiesene dritte Verfahren liegt intern (lib/zwei_verfahren.js) */
      + " OR (data->'cross_check'->'intern_verfahren'->'ertragswert'->>'value_eur') IS NOT NULL OR (data->'cross_check'->'intern_verfahren'->'sachwert'->>'value_eur') IS NOT NULL)"
      + ' ORDER BY external_ref, created_at DESC', [uid, refs]);
    const je = {};
    for (const r of rows) {
      /* v6950 · Eigennutzung wie im Profi-Bericht (§ 4 Abs. 2) */
      const ein = belwEingaben(r.cc, { objektart: r.property_type, darlehen: darl[r.external_ref], eigennutzung: r.usage_type === 'eigennutzung',
        erbbauzins_bestehen_bleibt: (b.erbbauzins_bestehen_bleibt && typeof b.erbbauzins_bestehen_bleibt === 'object' ? b.erbbauzins_bestehen_bleibt[r.external_ref] : null) || r.ezb || null });   /* v7100 */
      const erg = belwCheck(ein, b.parameter || {});
      erg.bericht = { report_id: r.report_id, created_at: r.created_at, address: r.address };
      je[r.external_ref] = erg;
    }
    refs.forEach((r) => { if (!je[r]) je[r] = { verfuegbar: false, grund: 'kein Marktbericht mit Ertrags- oder Sachwert (Stufe 3) für dieses Objekt' }; });
    res.json({ objekte: je, stand: new Date().toISOString().slice(0, 10) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* v5130 KK6 · Haus-Check aus dem GESPEICHERTEN Marktbericht eines App-Objekts (Eigennutzer, Vorschau eigennutzer):
   neuester Stand des Objekts mit Stufe-3-Quercheck, daraus der Wertteil (der Haupt-Dienst nimmt ihn nur ueber seine
   Weissliste, services/einzelcheck.js wertAus), der Beleihungswert nach § 4 Abs. 2 (eigennutzung) und das Umfeld an
   den Koordinaten des Berichts. Kein neuer Abruf des Berichts, keine Kosten ausser dem Umfeld (30 Tage gespeichert).
   POST { user_id, ref, darlehen, objektart, parameter } */
router.post('/hauscheck-objekt', async (req, res) => {
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  const b = req.body || {};
  const ref = String(b.ref || '');
  if (!/^[A-Za-z0-9_.:-]{1,80}$/.test(ref)) return res.status(400).json({ error: 'ref erforderlich' });
  try {
    const rows = await q(
      'SELECT report_id, created_at, property_type, data FROM mb.object_snapshots'
      + ' WHERE user_id = $1 AND external_ref = $2'
      + " AND (data->'cross_check') IS NOT NULL ORDER BY created_at DESC LIMIT 1", [uid, ref]);
    if (!rows.length) return res.json({ verfuegbar: false, grund: 'kein_bericht' });
    const r = rows[0], d = r.data || {};
    const art = String(b.objektart || r.property_type || '').toLowerCase();
    let belw = null;
    try {
      const ein = belwEingaben(d.cross_check, { objektart: art, darlehen: Number(b.darlehen) > 0 ? Number(b.darlehen) : null, eigennutzung: true });
      belw = ein ? belwCheck(ein, (b.parameter && typeof b.parameter === 'object') ? b.parameter : {}) : null;
    } catch (e) { belw = null; }
    try { if (d.cross_check) zweiVerfahren(d.cross_check); } catch (e) { /* v6120 · aeltere Staende: nur fuehrend und stuetzend */ }
    const a = d.address || {};
    let umfeld = null;
    try { if (Number.isFinite(Number(a.lat)) && Number.isFinite(Number(a.lon))) umfeld = await UmfeldService.analyze(Number(a.lat), Number(a.lon)); } catch (e) { umfeld = null; }
    try { rechenwegAnhaengen(d); } catch (e) { /* v5340e4 · Rechenweg Erbbaurecht aus dem gespeicherten Stand */ }
    res.json({ verfuegbar: true, report_id: r.report_id, created_at: r.created_at,
      data: { cross_check: d.cross_check, land_value: d.land_value, address: d.address, ref: d.ref, wertermittlung_herkunft: d.wertermittlung_herkunft,
        quellen_nachweis_markt: d.quellen_nachweis_markt },
      beleihungswert: belw, umfeld });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* v3172 · N121 Marktstatistik je Kreis (Portfolio-Modul): liest nur mb.baustatistik, nie live */
router.get('/market-stats/baukosten', async (req, res) => {
  try {
    const ags = req.query.ags ? String(req.query.ags).replace(/[^0-9]/g, '') : null;
    if (ags && !/^\d{5}$/.test(ags)) return res.status(400).json({ error: 'ags muss der fünfstellige Kreisschlüssel sein' });
    const d = await msBaukosten({ ags });
    if (ags && !d.kreise.length) return res.status(404).json(Object.assign({ error: 'Kreis nicht gefunden', ags }, { stand: d.stand }));
    res.json(d);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/market-stats/index', async (req, res) => {
  try { res.json({ baupreisindex: await msBpi(), lizenz: 'dl-de/by-2-0', quelle: 'Statistisches Bundesamt (Destatis), GENESIS-Online, 61261-0002' }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /objects/history?key=... (oder ?ref=DealPilot-ID) — zeitlicher Verlauf eines Objekts.
router.get('/objects/history', async (req, res) => {
  /* v942-userbind: user_id Pflicht. key/ref sind jetzt OPTIONAL -> ohne beides
     liefert die Route ALLE Berichte des Users ("Alle"-Filter der Liste). */
  /* v1769: war parseInt(). users.id ist eine UUID — parseInt stuempelt
     sie zu ihrem Ziffernpraefix oder zu NaN, und dann sucht die Abfrage
     eine Zahl, die in der Spalte nicht steht. _uidAus() prueft auf
     Unbedenklichkeit statt auf Zahligkeit und ist seit v1601 gebaut —
     an diesen fuenf Stellen wurde es nur nicht gerufen. */
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  const key = req.query.key, ref = req.query.ref;
  let cond = key ? ' AND object_key = $2' : (ref ? ' AND external_ref = $2' : '');
  let args = cond ? [uid, (key || ref)] : [uid];
  /* cockpit-tempo-1 . Sammelabruf fuer das Portfolio-Cockpit (dashboard.js _mbHistLaden): keys=k1,k2,...
     (bis 100 Objekt-Schluessel) und neueste=mit_wert liefern je Schluessel NUR den juengsten Stand mit
     Marktwert - genau den einen, den das Cockpit aus dem ganzen Verlauf auswaehlt. Gemessen 06.12.2026
     auf Staging: 21 Einzelabrufe mit zusammen 0,96 MB. Spalten und Nachbearbeitung wie oben, nur die
     Zeilenauswahl ist enger. Ohne neueste=mit_wert: alle Staende dieser Schluessel. Keine Backticks hier. */
  if (!key && !ref && typeof req.query.keys === 'string' && req.query.keys) {
    const keys = [...new Set(req.query.keys.split(',').map(function (x) { return x.trim(); }).filter(Boolean))];
    if (keys.length > 100 || keys.some(function (x) { return x.length > 200; })) return res.status(400).json({ error: 'keys: bis 100 Schluessel' });
    args = [uid, keys];
    cond = req.query.neueste === 'mit_wert'
      ? ' AND id IN (SELECT DISTINCT ON (object_key) id FROM mb.object_snapshots WHERE user_id = $1 AND object_key = ANY($2::text[]) AND market_value IS NOT NULL ORDER BY object_key, created_at DESC, id DESC)'
      : ' AND object_key = ANY($2::text[])';
  }
  try {
    const r = await q(
      `SELECT id, report_id, created_at, object_key, external_ref, object_label, address,
              property_type, living_area, build_year,
              market_value, market_value_low, market_value_high,
              median_sqm, gross_yield_pct, rent_multiplier, deal_score, micro_score, macro_score,
              price_cagr_pct, confidence, comparable_group, ai_mode,
              /* v3002 . Stufe des Berichts (1/2 Indikation, 3 Wertermittlung) - der Abgleich in den
                 Reitern Objekt und Miete sucht den letzten Bericht der Stufe 3. Keine Backticks hier. */
              (data->'ref'->>'wert_stufe') AS wert_stufe,
              /* v4390 . Wertermittlungsstichtag (JSON-Text mit datum/eigen) - der Objektwert der App gilt zu diesem
                 Stichtag, nicht zum Erstellungsdatum. Keine Backticks hier. */
              (data->>'wertermittlungsstichtag') AS wertermittlungsstichtag,
              /* ══ v1963 · DIE IMMOWERTV-WERTE GEHEN MIT ══════════════════
                 Marcel am 08.10.2026: „wenn wir die Stufe 3 gerechnet haben,
                 sollte der Verkehrswert bzw. Ertragswert auch unten in dem
                 Dropdown erscheinen unter Wertanker."

                 GEMESSEN: die Werte liegen laengst in data->cross_check
                 (Parkstr. 9: Sachwert 295.000, Ertragswert 355.000) - diese
                 SELECT-Liste hat sie nur nie mitgenommen. 23 Spalten, data
                 nicht darunter. Der Cross-Check lag in der Zeile und hat den
                 Server nie verlassen.

                 Ausgeliefert werden GENAU DIE DREI ZAHLEN, nicht der ganze
                 Datensatz: ein Verlauf mit 31 Staenden wuerde sonst jeden
                 vollstaendigen Bericht mitschleppen. */
              (data->'cross_check'->'sachwert'->>'value_eur')::numeric    AS sachwert_eur,
              (data->'cross_check'->'ertragswert'->>'value_eur')::numeric AS ertragswert_eur,
              /* ══ v1979 · DER RECHENWEG, VERDICHTET ════════════════════

                 Marcel am 08.10.2026: „bei dem Auswahlmenue Ertragswert
                 fuehrend haben wir zum Beispiel zwei Ertragswerte, einmal
                 vom 7.10. und vom 8.10. ... Kriegt man das irgendwie hin
                 zu sehen, wo der Unterschied ist, warum, dass der Kunde
                 das weiss?"

                 GEMESSEN an genau diesen zwei Berichten: 364.000 gegen
                 355.000, bei IDENTISCHER Miete (6,52), identischem Zins
                 und identischer Restnutzungsdauer. Der Unterschied steckt
                 in EINER Zeile des Rechenwegs:

                   7.10.  + sonstige Ertraege (1.080 EUR x Barwertfaktor)
                          = 9.256    -> 363.909
                   8.10.  diese Zeile fehlt           -> 354.653

                 Jemand hatte 1.080 EUR sonstige Ertraege eingetragen und
                 sie zwischen den Laeufen entfernt. Beide Rechenwege liegen
                 vollstaendig im Bericht (ertragswert.staffel, 11 bzw. 12
                 Zeilen) — sie haben den Server nur nie verlassen.

                 Mitgeliefert wird NICHT der ganze Rechenweg: ein Verlauf
                 mit 33 Staenden wuerde sonst 33 Staffeln mitschleppen.
                 Verdichtet auf Beschriftung und Betrag je Zeile — genau
                 das, was ein Vergleich braucht. */
              (SELECT jsonb_agg(jsonb_build_object('pos', e->>'pos', 'wert', e->>'wert'))
                 FROM jsonb_array_elements(coalesce(data->'cross_check'->'ertragswert'->'staffel', '[]'::jsonb)) e)
                AS ertrag_weg,
              (SELECT jsonb_agg(jsonb_build_object('pos', e->>'pos', 'wert', e->>'wert'))
                 FROM jsonb_array_elements(coalesce(data->'cross_check'->'sachwert'->'staffel', '[]'::jsonb)) e)
                AS sachwert_weg,
              /* v2393 . WIE WEIT TRAUT MAN DEM WERT? Marcel 19.10.2026: die Herkunfts-
                 stufe A bis E (v2401: dazu N, DealPilot-Formel, zwischen C und D)
                 schon bei der Uebergabe zeigen - man schaut nicht immer
                 in den Marktbericht. Ertragswert: Stufe des Liegenschaftszinssatzes;
                 Sachwert: Stufe des Sachwertfaktors bzw. vorlaeufig. Keine Backticks hier. */
              data->'cross_check'->'ertragswert'->>'liegenschaftszins_stufe' AS lzs_stufe,
              (data->'cross_check'->'sachwert'->>'vorlaeufig')::boolean AS sachwert_vorlaeufig,
              data->'cross_check'->'sachwert'->'sachwertfaktor'->>'stufe' AS swf_stufe,
              /* v2490 · Seit v2367 zieht der Bericht den Angebotsabschlag selbst ab;
                 market_value ist dann schon bereinigt. Der Verlauf im Reiter Objekt
                 zog ihn ein zweites Mal ab (Westerfeldstr. 140: 795.000 nach 15,9 Prozent,
                 im Verlauf 749.000 mit minus 5,8 Prozent). Satz und Rohwert gehen jetzt
                 mit; fehlen sie (Bericht vor v2367), ist market_value noch roh.
                 Keine Backticks hier. */
              (data->'valuation'->'market_value'->'angebot_abschlag'->>'pct')::numeric AS angebot_abschlag_pct,
              data->'valuation'->'market_value'->'angebot_abschlag'->>'herkunft' AS angebot_abschlag_herkunft,
              (data->'valuation'->'market_value'->'angebot_abschlag'->'roh'->>'estimated')::numeric AS market_value_roh,
              /* v2810 . Marcel 22.10.2026: in der Pilot-Analyse Marktpreisindikation, Ertrags-
                 und Sachwert gegenueberstellen - untere, mittlere, obere Spanne, mit und ohne
                 Abschlag, und erklaeren, warum sie auseinanderliegen. Dafuer gehen die rohe
                 Spanne, der nicht abgeschlagene Teil, die Ertragswert-Spanne (E4), die Miete
                 des Ertragswerts, die Bausteine des Sachwerts und der IRW-Vergleichswert mit.
                 Keine Backticks hier. */
              (data->'valuation'->'market_value'->'angebot_abschlag'->'roh'->>'low')::numeric AS market_value_roh_low,
              (data->'valuation'->'market_value'->'angebot_abschlag'->'roh'->>'high')::numeric AS market_value_roh_high,
              (data->'valuation'->'market_value'->'angebot_abschlag'->>'nicht_abgeschlagen_eur')::numeric AS abschlag_nicht_eur,
              data->'valuation'->'market_value'->'angebot_abschlag'->>'kurz' AS angebot_abschlag_kurz,
              /* v2947 . N78.4 - die Objektfaktoren zwischen Median x Flaeche und dem Wert ohne
                 Abschlag. Gemessen Westerfeldstr. 140: 2.165 x 390 = 844.350, ohne Abschlag
                 960.000, davon 73.615 nicht aus Angeboten; der Rest stand unbenannt.
                 Keine Backticks hier. */
              data->'valuation'->'factors' AS mpi_faktoren,
              data->'cross_check'->'ertragswert'->>'bezeichnung' AS ertragswert_bezeichnung,
              (data->'cross_check'->'ertragswert'->'lzs_spanne'->>'ertragswert_von_eur')::numeric AS ertragswert_von_eur,
              (data->'cross_check'->'ertragswert'->'lzs_spanne'->>'ertragswert_bis_eur')::numeric AS ertragswert_bis_eur,
              data->'cross_check'->'ertragswert'->'lzs_spanne'->>'deckung' AS ertragswert_spanne_deckung,
              (data->'cross_check'->'ertragswert'->>'miete_ist_qm')::numeric AS ew_miete_ist_qm,
              (data->'cross_check'->'ertragswert'->>'miete_vergleich_qm')::numeric AS ew_miete_vergleich_qm,
              (data->'cross_check'->'ertragswert'->>'rohertrag_pa_eur')::numeric AS ew_rohertrag_eur,
              CASE WHEN jsonb_typeof(data->'cross_check'->'ertragswert'->'miete_aufteilung'->'einheiten') = 'array' THEN
                (SELECT round(sum((e->'band'->>'anker_qm')::numeric * (e->>'wfl')::numeric) / nullif(sum((e->>'wfl')::numeric), 0), 2)
                   FROM jsonb_array_elements(data->'cross_check'->'ertragswert'->'miete_aufteilung'->'einheiten') e
                  WHERE jsonb_typeof(e->'band') = 'object' AND (e->'band'->>'anker_qm') IS NOT NULL AND (e->>'wfl') IS NOT NULL)
              END AS ew_miete_markt_haus_qm,
              data->'cross_check'->'ertragswert'->'miete_stufe'->>'etikett' AS ew_miete_stufe,
              (data->'cross_check'->'sachwert'->>'bodenwert_eur')::numeric AS sw_bodenwert_eur,
              (data->'cross_check'->'sachwert'->>'gebaeude_sachwert_eur')::numeric AS sw_gebaeude_eur,
              CASE WHEN jsonb_typeof(data->'cross_check'->'sachwert'->'sachwertfaktor') = 'number'
                   THEN (data->'cross_check'->'sachwert'->>'sachwertfaktor')::numeric END AS sw_faktor,
              (data->'cross_check'->'sachwert'->>'restnutzungsdauer_jahre')::numeric AS sw_rnd_jahre,
              (data->'cross_check'->'sachwert'->>'marktangepasst')::boolean AS sw_marktangepasst,
              /* v5320e3 · Erbbaurecht des Berichts fuer den Wertanker der App (ein Wert, keine zweite Rechnung).
                 Keine Backticks hier. */
              (data->'cross_check'->'erbbaurecht'->>'erbbaurechtswert')::numeric AS erbbau_wert_eur,
              data->'cross_check'->'erbbaurecht'->>'basis' AS erbbau_basis,
              (data->'cross_check'->'erbbaurecht'->>'vorlaeufig')::boolean AS erbbau_vorlaeufig,
              (data->'erbbaurecht_mpi'->>'erbbaurechtswert')::numeric AS erbbau_mpi_wert_eur,
              data->'cross_check'->'erbbaurecht' AS erbbau_detail,
              data->'erbbaurecht_mpi' AS erbbau_mpi_detail,
              data->'cross_check'->'sachwert'->>'sachwertfaktor_grund' AS sw_faktor_grund,
              /* v2987 · angewandte Umrechnung Grundstücksgröße (ErtragswertService out.flaechenaufteilung) -
                 der Reiter Objekt zeigt den Wert, den die DealPilot-Formel bzw. der Ausschuss im Bericht ergab */
              data->'cross_check'->'bodenwert'->'flaechenaufteilung'->>'koeffizient_bauland'      AS uk_k_bauland,
              data->'cross_check'->'bodenwert'->'flaechenaufteilung'->>'koeffizient_bezugsgroesse' AS uk_k_bezug,
              data->'cross_check'->'bodenwert'->'flaechenaufteilung'->>'bezugsgroesse_qm'          AS uk_bezug_qm,
              data->'cross_check'->'bodenwert'->'flaechenaufteilung'->>'bodenwert_eur_qm'          AS uk_bw_qm,
              data->'cross_check'->'bodenwert'->'flaechenaufteilung'->>'quelle_art'                AS uk_quelle_art,
              /* v3252 · Marcel 09.11.2026: „Bei Umrechnung WGFZ steht nur Tabelle vorhanden -
                 koennen wir den Wert dort nicht angeben?" Der Bericht rechnet die WGFZ-Umrechnung
                 (ReportOrchestrator, umrechnung_wgfz.js) und legt sie unter cross_check.flaeche.wgfz
                 ab (Faktor, Koeffizient Objekt/Zone, WGFZ Objekt/Zone, Grund, Hinweis). Die Zeile
                 im Rechenweg des Bodenwerts (pos GFZ-Umrechnung) steht auch dann da, wenn flaeche
                 fehlt. Beides nur gelesen, nichts neu gerechnet. Keine Backticks hier. */
              data->'cross_check'->'flaeche'->'wgfz' AS wgfz_angewandt,
              jsonb_path_query_first(data, '$.cross_check.bodenwert.schritte[*] ? (@.pos == "GFZ-Umrechnung").detail') #>> '{}' AS wgfz_schritt,
              CASE WHEN (data->'cross_check'->'vergleichswert_irw'->>'verfuegbar') = 'true'
                   THEN (data->'cross_check'->'vergleichswert_irw'->>'vergleichswert_eur')::numeric END AS irw_vergleichswert_eur,
              /* v1965: das FUEHRENDE Verfahren. Marcel am 08.10.2026:
                 „welcher ist jetzt der fuehrende? Vielleicht sollte man das
                 dann mit in dem Dropdown mit angeben."

                 Der Bericht entscheidet das laengst und schreibt es nach
                 cross_check.verfahrenswahl (Parkstr. 9: ertragswert, Grund
                 „Renditeobjekt", Quelle Paragraf 6 Abs. 1 ImmoWertV).
                 Es stand nur nirgends.

                 KEINE BACKTICKS in diesem Kommentar: er steht INNERHALB
                 eines Template-Literals. Ein Backtick beendet die
                 Zeichenkette und zerlegt die Datei - in dieser Sitzung
                 schon einmal passiert, an genau dieser Stelle. */
              /* ══ v2156 · DER ZINS, DER DEN ERTRAGSWERT ERZEUGT ══════════
                 Marcel am 12.10.2026: „auch Finanzierung und
                 Liegenschaftszinsen und Wertgutachten, dass auch wirklich
                 alles damit einfliesst."

                 GEMESSEN: der Ertragswert geht seit v1963 ueber diese
                 Schnittstelle, der Zinssatz NICHT. In der Pilot-Analyse
                 stand damit der Ertragswert ohne die Groesse, die ihn
                 erzeugt — und 400 Zeilen weiter oben im selben Prompt das
                 Objektfeld lzs_pct aus dem Formular. Zwei Zahlen zur
                 selben Sache, ohne Beruehrung.

                 Mitgeliefert wird auch die HERKUNFT: ein amtlicher Satz
                 des Gutachterausschusses und ein Rueckfall sind nicht
                 dasselbe, und genau das muss die Analyse sagen koennen.
                 Die Stufe traegt A-E und N (v2401), dazu der Zweig des Ausschusses, der
                 Jahrgang und ob der Satz aus dem Register kam.

                 KEINE BACKTICKS IN DIESEM KOMMENTAR. Er steht in einem
                 Template-Literal, und dort beendet ein Backtick das
                 Literal — auch mitten in etwas, das wie ein Kommentar
                 aussieht. Mir ist das am 12.10.2026 ZWEIMAL passiert,
                 hier und in unterlagenService.js (v2152). */
              (data->'cross_check'->'assumptions'->>'liegenschaftszins_pct_effektiv')::numeric
                AS lzs_pct,
              (data->'cross_check'->'assumptions'->>'liegenschaftszins_stufe')      AS lzs_stufe,
              (data->'cross_check'->'assumptions'->>'liegenschaftszins_zweig')      AS lzs_zweig,
              (data->'cross_check'->'assumptions'->>'liegenschaftszins_berichtsjahr') AS lzs_berichtsjahr,
              (data->'cross_check'->'assumptions'->>'liegenschaftszins_aus_register')::boolean
                AS lzs_aus_register,
              (data->'cross_check'->'assumptions'->>'gnd_jahre')::numeric           AS gnd_jahre,
              (data->'cross_check'->'assumptions'->>'bwk_quote')::numeric           AS bwk_quote,
              /* v2256 · Marcel 15.10.2026: der Vergleichswert als eigener
                 Eintrag im Verlauf, „dann kann man den auch vergleichen".
                 Amtlich ist er nur mit einem Vergleichsfaktor des
                 zustaendigen Ausschusses - sonst stammt er aus Angebots-
                 preisen (gemessen Bericht 213: 246.000 = roher Angebotswert,
                 amtlicher_vergleichsfaktor.verfuegbar = false). Die Bedingung
                 steht VOR dem Literal, nicht darin (Backtick-Falle). */
              (data->'cross_check'->'comparison'->>'vergleichswert_eur')::numeric AS vergleichswert_eur,
              /* v2999 · amtlich ist auch der Vergleichsfaktor aus dem REGISTER (Berlin, Barnim, Ernte HE/HH/BB/NI/Ost):
                 bis hier zaehlte nur die NRW-Tabelle (amtlicher_vergleichsfaktor), ein Registerfaktor kam in App und
                 PDF nie als Vergleichswert an. comparison.basis = kaufpreise sagt es fuer alle Wege. */
              (coalesce((data->'cross_check'->'amtlicher_vergleichsfaktor'->>'verfuegbar')::boolean, false)
                OR coalesce(data->'cross_check'->'comparison'->>'basis', '') = 'kaufpreise') AS vergleichsfaktor_amtlich,
              (data->'cross_check'->'comparison'->>'bezeichnung')    AS vergleich_bezeichnung,
              (data->'cross_check'->'comparison'->>'basis_hinweis')  AS vergleich_hinweis,
              (data->'cross_check'->'comparison'->'amtlicher_vergleich'->>'ausschuss') AS vergleich_ausschuss,
              (data->'cross_check'->'comparison'->>'angebotswert_eur')::numeric AS angebotswert_eur,
              (data->'cross_check'->'verfahrenswahl'->>'verfahren')  AS fuehrend,
              (data->'cross_check'->'verfahrenswahl'->>'grund')      AS fuehrend_grund,
              (data->'cross_check'->'verfahrenswahl'->>'quelle')     AS fuehrend_quelle,
              /* ══ v2157 · DIE LAGE, ZWEIMAL ERHOBEN, GEHT MIT ════════════
                 Marcel am 12.10.2026: „wir haben ja auch im Objekt ...
                 Wertsteigerungspotenzial, Nachfrageindikatoren,
                 Bevoelkerungsentwicklung, Entwicklungsmoeglichkeiten. Also
                 dass wir da wirklich die Daten halt auch abfragen und
                 verwerten und das auch gegenueberstellen."

                 GEMESSEN an Bericht 176: der Bericht traegt BEIDE Seiten -
                 assessment (aus Messdaten abgeleitet) und
                 nutzer_einschaetzung (die Objektfelder) - und sie weichen
                 in vier von fuenf Punkten ab. Keine der beiden verliess
                 den Server in Richtung Pilot-Analyse.

                 Dazu der Bevoelkerungstrend (gemessen) - NICHT die
                 Makro-Teilwerte: ScoringService setzt fuer fehlende
                 Kennzahlen Ersatzwerte ein und meldet trotzdem estimated
                 false. Bei Bericht 176 ist nur der Bevoelkerungsteil
                 gemessen, fuenf von sechs Teilwerten sind Platzhalter.
                 Und der Zensus-Block samt
                 seinem available-Schalter - damit die Analyse sagen kann,
                 dass er FEHLT, statt ihn zu erfinden.

                 KEINE BACKTICKS IN DIESEM KOMMENTAR (Template-Literal). */
              (data->'assessment')                                          AS lage_bericht,
              (data->'nutzer_einschaetzung')                                AS lage_nutzer,
              (data->>'bevoelkerung_trend_pct')::numeric                    AS bevoelkerung_trend_pct,
              (data->'zensus')                                              AS zensus,
              /* v3157 . Schnittstelle: Herkunft A-E/N mit Klartext und Weg, Quellennachweis der verwendeten
                 Registersaetze und der Marktdaten, Wertermittlungsstichtag. Keine Backticks hier. */
              (data->'wertermittlung_herkunft')                             AS herkunft,
              (data->'cross_check'->'quellen_nachweis')                     AS quellen_nachweis,
              (data->'quellen_nachweis_markt')                              AS quellen_nachweis_markt,
              (data->>'wertermittlungsstichtag')                            AS wertermittlungsstichtag,
              /* v5450a2 . Angebotswert immer daneben (Wunsch Portfolio-Strategie): Zahl der Angebote,
                 amtlicher Vergleichswert und Basis des fuehrenden Verfahrens. Keine Backticks hier. */
              (data->'sale'->>'sample_size')::numeric                       AS angebote_anzahl,
              (data->'cross_check'->'comparison'->'amtlicher_vergleich'->>'wert_eur')::numeric AS amtlicher_vergleich_eur,
              (data->'cross_check'->'comparison'->'amtlicher_vergleich'->>'art') AS amtlicher_vergleich_art,
              (data->'cross_check'->'verfahrenswahl'->>'basis')             AS fuehrend_basis,
              /* v6120 . fuer die Wahl des stuetzenden Verfahrens je Stand (lib/zwei_verfahren.js waehle). Keine Backticks hier. */
              (data->'cross_check'->'verfahrenswahl'->'weitere')            AS fuehrend_weitere,
              (data->'cross_check'->'verfahrenswahl'->>'waere')             AS fuehrend_waere,
              (data->'cross_check'->'verfahrenswahl'->>'fehlt')             AS fuehrend_fehlt,
              (data ? 'cross_check')                                        AS hat_crosscheck
         FROM mb.object_snapshots
        WHERE user_id = $1${cond}
        ORDER BY created_at ASC`,
      args
    );
    /* v5450a2 · ein Feld, beschriftet, auch fuer Berichte vor v5450a2 (aus den Spalten) */
    for (const x of r) { try { x.angebotswert = angebotswertAusVerlauf(x); } catch (e) { x.angebotswert = null; } }
    /* v6120 · welche Verfahren dieser Stand ausweist (fuehrend und stuetzend). Der Wertanker im Reiter Objekt
       bietet nur diese an. Dieselbe Regel wie im Bericht, aus den Spalten oben, nichts neu gerechnet. */
    for (const x of r) {
      try {
        const _amtl = x.vergleichsfaktor_amtlich === true || x.vergleichsfaktor_amtlich === 't';
        const _vw = { verfahren: x.fuehrend || null, waere: x.fuehrend_waere || null, fehlt: x.fuehrend_fehlt || null,
          basis: x.fuehrend_basis || null, weitere: Array.isArray(x.fuehrend_weitere) ? x.fuehrend_weitere : [] };
        const _cc = { verfahrenswahl: _vw,
          ertragswert: { available: x.ertragswert_eur != null, value_eur: x.ertragswert_eur },
          sachwert: { available: x.sachwert_eur != null, value_eur: x.sachwert_eur },
          vergleichswert_irw: { verfuegbar: x.irw_vergleichswert_eur != null, vergleichswert_eur: x.irw_vergleichswert_eur },
          comparison: { basis: _amtl ? 'kaufpreise' : 'angebote', vergleichswert_eur: x.vergleichswert_eur } };
        const _w = verfahrenWaehlen(_cc);
        x.stuetzend = _w.stuetzend;
        x.stuetzend_abweichung_pct = _w.abweichung_pct;
        x.verfahren_ausgewiesen = [_w.fuehrend, _w.stuetzend].filter(Boolean);
      } catch (e) { x.verfahren_ausgewiesen = null; }
    }
    res.json({ key: key || null, ref: ref || null, count: r.length, history: r });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ══ v2431 · GET /objects/stufe3?user_id=…[&ref=…] — liegt ein Bericht Stufe 3 vor? ══
 * Marcel 19.10.2026: der Ertragswert im Zielbild gehoert zu Stufe 3 (Geld).
 * Erkannt wird Stufe 3 an der Stufe, mit der der Bericht ABGERECHNET wurde:
 * der Proxy schreibt sie seit v1435 in overrides.wert_stufe, der Orchestrator
 * legt sie in data.ref.wert_stufe ab (gemessen 19.10.2026: 154 Stufe-3-,
 * 21 Stufe-2-, 111 Stufe-1-Staende, 16 ohne Angabe = vor v1435).
 * NICHT an einem vorhandenen Ertragswert im Quercheck: vor dem Stufenschnitt
 * trugen auch Berichte Stufe 2 einen - die waeren eine Freigabe ohne Bezahlung.
 * Nur LESEND, nur intern (der Haupt-Backend-Proxy ruft es, kein Weg von aussen).
 * Die Adresse geht mit: der Proxy prueft, ob der Bericht zum Objekt passt. */
/* v6640 . Berichte OHNE Objektbezug an derselben Anschrift (Altbestand der alten Marktbericht-App,
   object_key geo:...) als VORSCHLAG fuer die Liste am Objekt, und die Zuordnung auf Klick.
   Die Anschrift des Objekts kommt vom Haupt-Backend aus der Objekt-Tabelle (nie aus dem Browser),
   die Pruefung steht an EINER Stelle (lib/bericht_zuordnung.js: Strasse und Hausnummer genau, PLZ).
   Keine Backticks hier. */
router.get('/objects/ohne-bezug', async (req, res) => {
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  const o = { str: req.query.str, hnr: req.query.hnr, plz: req.query.plz };
  if (!/^\d{5}$/.test(String(o.plz || '')) || !o.str || !o.hnr) return res.json({ vorschlaege: [], grund: 'anschrift_unvollstaendig' });
  try {
    const r = await q(
      'SELECT id, report_id, created_at, address, property_type, living_area, build_year, market_value,'
      + " (data->'ref'->>'wert_stufe') AS wert_stufe,"
      + " (data->'cross_check'->'sachwert'->>'value_eur')::numeric AS sachwert_eur,"
      + " (data->'cross_check'->'ertragswert'->>'value_eur')::numeric AS ertragswert_eur,"
      + " (data->'cross_check'->'sachwert'->>'vorlaeufig')::boolean AS sachwert_vorlaeufig,"
      + " (data->'cross_check'->'sachwert'->>'marktangepasst')::boolean AS sw_marktangepasst,"
      + " (data->'cross_check'->'verfahrenswahl'->>'verfahren') AS fuehrend,"
      + " (data->'valuation'->'market_value'->'angebot_abschlag'->>'pct')::numeric AS angebot_abschlag_pct"
      + ' FROM mb.object_snapshots'
      + ' WHERE user_id = $1 AND external_ref IS NULL AND report_id IS NOT NULL AND address LIKE $2'
      + ' ORDER BY created_at DESC, id DESC LIMIT 200',
      [uid, '%' + String(o.plz) + '%']);
    const vorschlaege = (r.rows || r || []).filter(function (x) { return adressePasst(x.address, o); });
    res.json({ vorschlaege });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/objects/zuordnen', async (req, res) => {
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  const b = req.body || {};
  const rid = parseInt(b.report_id, 10), ref = String(b.ref || '');
  if (!(rid > 0) || !BERICHT_UUID.test(ref)) return res.status(400).json({ error: 'report_id und ref (Objekt-ID) erforderlich' });
  try {
    const s = await q1('SELECT id, property_id, external_ref, address FROM mb.object_snapshots WHERE report_id = $1 AND user_id = $2', [rid, uid]);
    if (!s) return res.status(404).json({ error: 'kein Bericht (id=' + rid + ')' });
    if (s.external_ref) return res.status(409).json({ error: 'schon_zugeordnet', external_ref: s.external_ref });
    if (!adressePasst(s.address, { str: b.str, hnr: b.hnr, plz: b.plz })) return res.status(422).json({ error: 'adresse_passt_nicht', address: s.address });
    await q("UPDATE mb.object_snapshots SET external_ref = $1, object_key = 'dp:' || $1 WHERE id = $2 AND user_id = $3 AND external_ref IS NULL", [ref, s.id, uid]);
    if (s.property_id != null) await q('UPDATE mb.properties SET external_ref = $1 WHERE id = $2 AND external_ref IS NULL', [ref, s.property_id]);
    console.log('[mb] report ' + rid + ' dem Objekt ' + ref + ' zugeordnet (user ' + uid + ', vorher object_key geo)');
    res.json({ ok: true, report_id: rid, external_ref: ref });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/objects/stufe3', async (req, res) => {
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  const ref = req.query.ref ? String(req.query.ref).slice(0, 64) : null;
  try {
    const r = await q(
      'SELECT DISTINCT ON (external_ref) external_ref, address, report_id, created_at'
      + ' FROM mb.object_snapshots'
      + " WHERE user_id = $1 AND external_ref IS NOT NULL AND (data->'ref'->>'wert_stufe') = '3'"
      + (ref ? ' AND external_ref = $2' : '')
      + ' ORDER BY external_ref, created_at DESC',
      ref ? [uid, ref] : [uid]);
    res.json({ ref: ref, count: r.length, berichte: r });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/verlauf-text', async (req, res) => {
  /* v1769: war parseInt(). users.id ist eine UUID — parseInt stuempelt
     sie zu ihrem Ziffernpraefix oder zu NaN, und dann sucht die Abfrage
     eine Zahl, die in der Spalte nicht steht. _uidAus() prueft auf
     Unbedenklichkeit statt auf Zahligkeit und ist seit v1601 gebaut —
     an diesen fuenf Stellen wurde es nur nicht gerufen. */
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  try {
    const out = await generateVerlaufText(req.body || {});
    if (out.error && !out.text) return res.status(502).json({ error: out.error });
    res.json({ text: out.text || '', ki_posten: out.ki_posten || [] });   /* v3318 */
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/destatis/check', async (req, res) => {
  if (!destatisEnabled()) return res.json({ configured: false, hinweis: 'Kein DESTATIS_TOKEN in .env gesetzt.' });
  const r = await DestatisConnector.logincheck();
  res.json({ configured: true, ok: r.ok, base: r.base,
    hinweis: r.ok ? ('Zugangsdaten gültig (Pfad: ' + r.base + ') – Sozioökonomie kann angebunden werden.')
                  : 'Anmeldung fehlgeschlagen: ' + (r.reason || r.status || 'unbekannt'),
    status: r.status, username: r.username });
});

// GET /zensus/objekt?plz=32120&ort=Hiddenhausen&baujahr=1964&wfl=233
// v2162 · Zensus 2022 fuer EIN Objekt: Gemeinde (nur wenn eindeutig) und
// Kreis, Miete und Leerstand passend zu Baujahr und Flaeche, die Dauer des
// Leerstands. Fuer die Reiter Miete und Investitionen der Haupt-App.
// Referenzdaten, kein Nutzerbezug — deshalb ohne user_id.
/* D10 · Prüfbericht D9 Befund 4 · die Gemeinden einer PLZ (Ortsauswahl bei mehrdeutiger PLZ). Referenzdaten, ohne user_id. */
router.get('/plz/gemeinden', async (req, res) => {
  try {
    const plz = String(req.query.plz || '').trim();
    if (!/^\d{5}$/.test(plz)) return res.status(400).json({ error: 'plz_fehlt' });
    res.json({ plz, gemeinden: await AgsResolver.gemeindenFuerPlz(plz) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/zensus/objekt', async (req, res) => {
  try {
    const plz = String(req.query.plz || '').trim();
    if (!/^\d{5}$/.test(plz)) return res.status(400).json({ error: 'plz_fehlt' });
    const zahl = (v) => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
    const [k, g] = await Promise.all([
      AgsResolver.fromPostcode(plz).catch(() => null),
      AgsResolver.gemeindeEindeutig(plz, req.query.ort).catch(() => null)
    ]);
    if (!k) return res.json({ available: false, reason: 'plz_unbekannt' });
    const z = await ZensusConnector.lookupDb({ kreisAgs: k.kreis_ags, gemeindeAgs: g && g.gemeinde_ags,
      baujahr: zahl(req.query.baujahr), wohnflaeche: zahl(req.query.wfl) });
    res.json(Object.assign({}, z, { gemeinde_eindeutig: g ? g.eindeutig : null }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /zensus/fortgeschrieben?plz=32049&ort=Herford&baujahr=1975&wfl=80
// v3028 · Zensus-Bestandsmiete (15.05.2022) eines Orts und seiner Klassen (Baujahr,
// Wohnungsgroesse), mit dem Index der Nettokaltmieten (Destatis, 2020 = 100) auf den
// JUENGSTEN bekannten Monat fortgeschrieben - dieselbe Rechnung wie im Ertragswert
// (lib/zensus_miete.js zensusMieteAmStichtag, nkmIndexAm). Fuer die Piloten
// (backend objektWissen.js, Werkzeug marktmiete). Nie erfunden: ohne Zensuswert kein Ergebnis.
router.get('/zensus/fortgeschrieben', async (req, res) => {
  try {
    const plz = String(req.query.plz || '').trim();
    if (!/^\d{5}$/.test(plz)) return res.status(400).json({ error: 'plz_fehlt' });
    const zahl = (v) => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
    const [k, g] = await Promise.all([
      AgsResolver.fromPostcode(plz).catch(() => null),
      AgsResolver.gemeindeEindeutig(plz, req.query.ort).catch(() => null)
    ]);
    if (!k) return res.json({ available: false, reason: 'plz_unbekannt' });
    const z = await ZensusConnector.lookupDb({ kreisAgs: k.kreis_ags, gemeindeAgs: g && g.gemeinde_ags,
      baujahr: zahl(req.query.baujahr), wohnflaeche: zahl(req.query.wfl) });
    const jetzt = new Date();
    const r = zensusMieteAmStichtag(z, jetzt);
    if (!r) return res.json({ available: false, reason: 'kein_zensuswert' });
    const idx = r.index || nkmIndexAm(jetzt);
    const monat = idx && /^\d{4}-\d{2}$/.test(String(idx.bezug)) ? idx.bezug : null;
    const mmjj = monat ? monat.slice(5, 7) + '/' + monat.slice(0, 4) : (idx ? String(idx.bezug) : null);
    res.json({ available: true, qm: r.qm, roh_qm: r.roh_qm, faktor: r.faktor, ebene: r.ebene, gebiet: r.gebiet,
      klassen: r.klassen.map((x) => ({ art: x.art, klasse: x.klasse || null, roh_qm: x.qm, qm: Math.round(x.qm * r.faktor * 100) / 100 })),
      index: idx ? { wert: idx.wert, monat: monat || idx.bezug, basis_monat: NKM_INDEX.basis_monat, basis_wert: NKM_INDEX.basis_wert,
        quelle: NKM_INDEX.quelle, quelle_url: NKM_INDEX.quelle_url } : null,
      stand_zensus: '2022-05-15', fortgeschrieben_auf: monat,
      etikett: 'Zensus 2022, fortgeschrieben auf ' + (mmjj || '?') + ' mit dem Nettokaltmieten-Index',
      text: r.text, quelle: r.quelle,
      gemeinde_eindeutig: g ? g.eindeutig : null });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /lage/gemessen?adresse=&plz=&ort=&objektart= — v2175 · die messbaren Lage-Felder
// (Makro, Mikro, Bevoelkerung, Nachfrage = Vermarktungsdauer, Mietausfall = Zensus-Leerstand; v2518)
// mit Wert, Stufe, Schwelle und Quelle.
// Referenzdaten, keine GeoMap-Kosten; nur Geoapify fuer die Mikrolage (7 Tage im Speicher).
router.get('/lage/gemessen', async (req, res) => {
  try {
    const plz = String(req.query.plz || '').trim();
    /* v2175b: hier stand /^d{5}$/ - der Backslash ging im Erzeugerskript verloren */
    if (!/^\d{5}$/.test(plz) && !req.query.adresse) return res.status(400).json({ error: 'plz_fehlt' });
    res.json(await messeLage({ adresse: req.query.adresse || null, plz: plz || null, ort: req.query.ort || null,
      objektart: req.query.objektart || null }));   /* v2518: Objektart fuer die Vermarktungsdauer */
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /bwk/ansaetze?jahr=2026 — v2186 · Anlage-3-Bewirtschaftungskosten zum Stichtag,
// je Objektart, mit Quelle. Eine Quelle fuer Ertragswert UND Haupt-App (bwk-profil.js).
router.get('/bwk/ansaetze', (req, res) => {
  try { res.json(bwkAnsaetze(req.query.jahr)); } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /mietspiegel?ags=05766020 — v3250 · Satz des Mietspiegel-Verzeichnisses (lib/mietspiegel/verzeichnis.json):
// Art, Stand, Gültigkeit, Vermutungsfrist, Link. Ohne Satz { art: null, gefunden: false, hinweis } mit dem Weg
// (§ 558c Abs. 4 BGB: Pflicht ab 50.000 Einwohnern). Nur Datei, keine DB, kein Kontingent.
// v3255: + werte_verfuegbar; mit &baujahr=&wfl= (&lage=&ausstattung=&merkmale=a,b) + werte { unten, mittel, oben, zelle, rechnung, hinweise }.
// v3266: + naeherung_verfuegbar; ohne verwendbare Werte mit &baujahr=&wfl= + naeherung { qm, text, rechnung, hinweise, ... }.
// v5080 · GET /mietspiegel/waechter — Stand des Mietspiegel-Wächters (services/MietspiegelWaechterService.js) für
// Admin › Betrieb: geänderte Quellen (neue Ausgabe?), abgelaufene Wertedateien, Abruffehler. Nur lesen.
router.get('/mietspiegel/waechter', async (req, res) => {
  try { res.json(await msWaechterStand()); } catch (e) { res.status(500).json({ error: e.message }); }
});
// GET /nebenkosten?ags=05758020&wfl=140&art=efh — nn6 (26.11.2026): laufende Wohnnebenkosten ohne Heizung je Posten
// mit Herkunft (Grundsteuer als Durchschnitt der Gemeinde, übrige Posten Bundesschnitt). Nur Datei, keine DB.
router.get('/nebenkosten', (req, res) => {
  const ags = String(req.query.ags || '');
  if (!/^\d{8}$/.test(ags)) return res.status(400).json({ error: 'ags (8-stellig) erforderlich' });
  try { res.json(nebenkostenFuer(ags, { wfl: req.query.wfl, art: req.query.art })); } catch (e) { res.status(500).json({ error: e.message }); }
});

/* MT3 · 01.12.2026 · der Rumpf der Route als Funktion: /mietspiegel und /mietspiegel/raster rechnen an DERSELBEN Stelle */
async function mietspiegelAntwort(query, opts) {
  /* M8 · opts.tabelle (Raster-Route): aus gesperrten Mietspiegeln nie mehrere Werte, dort rechnet die Näherung */
  const mo = { tabelle: !!(opts && opts.tabelle) };
  {
    /* D4 · 30.11.2026 · Wohnungsgröße und Haus-Regel an EINER Stelle (naeherung.js wohnungQuery): mit wfl_objekt teilt die
       Route selbst durch die Wohnungszahl (ZFH ohne Angabe = 2), haus nur bei einer Wohnung. Alle Teile der Antwort
       (Mietspiegel-Werte, Näherung, Vergleichsmiete der Wohnung) rechnen mit derselben Fläche. */
    const qn = msWohnungQuery(query);
    const r = mietspiegelFuer(qn.ags);
    if (!r) return { status: 400, satz: { error: 'ags (8-stellig) erforderlich' } };
    /* v3255 · Werte (lib/mietspiegel/werte/<ags>.json): werte_verfuegbar immer; mit baujahr und/oder wfl
       zusätzlich werte = mietspiegelWerteFuer(...) für dieses Objekt (außerhalb der Tabelle null mit Hinweis). */
    const satz = mietspiegelMitWerten(r, qn, undefined, mo);
    /* v3266 · DealPilot-Näherung (lib/mietspiegel/naeherung.js) NUR ohne verwendbare Mietspiegel-Werte (keine Datei, gesperrt
       und nicht ausgeliefert, Speicherverbot, kein/unklarer Mietspiegel) - aus der Zensus-Bestandsmiete der Gemeinde. */
    await mietspiegelMitNaeherung(satz, qn, (ags) => q(
      "SELECT ebene, dimension, auspraegung, auspraegung_text, wert, gebiet_name FROM mb.zensus_werte WHERE kennzahl = 'nettokaltmiete_qm' AND ((ebene = 'gemeinde' AND ags = $1) OR (ebene = 'kreis' AND dimension = 'flaeche' AND ags = substr($1, 1, 5)))",
      [ags]));
    /* v3343 · Vergleichsmiete der Wohnung, Einordnung in die Spanne und Zielbild-Maximum (lib/mietanker.js) -
       dieselbe Rechnung wie im Wertkern. Merkmale: standardstufe, mikrolage, mod_punkte, zustand; ausnahme 556e|556f;
       zieljahr + mietstg fuer die Fortschreibung. Werte mit Rechtevorbehalt nur, wo die Route sie selbst ausliefert. */
    if (qn.wfl && (satz.werte || satz.naeherung)) {
      try {
        const ags = String(satz.ags || '').replace(/\D/g, '');
        let w = satz.werte && satz.werte.mittel > 0 ? msAusgabeWerteFuer(ags, { nurFrei: String(qn.nur_frei) === '1', tabelle: mo.tabelle }).werte : null;   /* M8 */
        const jahr = new Date().getUTCFullYear();
        const zeilen = (!w && satz.naeherung && satz.naeherung.qm > 0) ? await q(
          "SELECT ebene, dimension, auspraegung, auspraegung_text, wert, gebiet_name FROM mb.zensus_werte WHERE kennzahl = 'nettokaltmiete_qm' AND ((ebene = 'gemeinde' AND ags = $1) OR (ebene = 'kreis' AND dimension = 'flaeche' AND ags = substr($1, 1, 5)))", [ags]) : null;
        const merk = {};
        String(qn.merkmale || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => { const i = x.indexOf(':'); if (i > 0) merk[x.slice(0, i).trim()] = x.slice(i + 1).trim(); else merk[x] = true; });
        if (w) msHausAnwenden(w, qn.objektart, merk);   /* v5080 · Hauszuschlag auch in der Vergleichsmiete der Wohnung */
        const k = { ags, werte: w, naeherung_param: w ? null : msNaeherungParameter(), zensus_zeilen: zeilen, baujahr: qn.baujahr,
          haus: qn.haus,   /* D3, D4 */
          objektart: qn.objektart || null,   /* D7 · Haus-Regel des Mietspiegels wie in satz.werte (werte.js hausWerteAnwenden) */
          lage: (satz.lage_wahl && satz.lage_wahl.lage) || qn.lage || null, lage_wahl: satz.lage_wahl || null,   /* v5910 · eigene Angabe vor Lage-Verzeichnis */
          ausstattung: qn.ausstattung || null, merkmale: merk,
          signale: signaleAus({ standardstufe: qn.standardstufe, mikrolage: qn.mikrolage, mod_punkte: qn.mod_punkte,
            baujahr: qn.baujahr, zustand: qn.zustand }, jahr) };
        const v = vergleichsmieteWohnung(k, qn.wfl);
        if (v) {
          const br = mietpreisbremseFuer(ags);
          /* v7410 · Marcel 10.12.2026: markt_qm = Marktdurchschnitt der Angebote OHNE Abschlag, dazu Spanne (markt_von, markt_bis),
             Anzahl und Umkreis. Nur Einordnung unter dem Maximum (Oberwert × Faktor), er deckelt nicht. Nur Zahlen, nie ein
             Quellenname. Bis v7410: Angebotsmiete nach Abschlag als Maximum ohne Bremse (M1a). */
          const _qz = (k) => { const x = Number(String(qn[k] || '').replace(',', '.')); return x > 1 && x < 60 ? Math.round(x * 100) / 100 : null; };
          const _mq = _qz('markt_qm');
          const markt = _mq ? { qm: _mq, von: _qz('markt_von'), bis: _qz('markt_bis'),
            anzahl: Number(qn.markt_anzahl) > 0 ? Math.round(Number(qn.markt_anzahl)) : null,
            umkreis_km: Number(qn.markt_umkreis_km) > 0 && Number(qn.markt_umkreis_km) < 100 ? Number(qn.markt_umkreis_km) : null } : null;
          satz.vergleich_wohnung = { quelle: v.quelle, genauigkeit: v.genauigkeit || null, unten: v.unten, mittel: v.mittel, oben: v.oben, ca: v.ca, qm: v.qm,
            einordnung: v.einordnung, etikett: v.etikett, herkunft: v.herkunft, haus: v.haus || null, haus_zuschlag_pct: v.haus_zuschlag_pct || null };   /* D7 */
          satz.ziel_maximum = zielMaximum(v, br, (qn.ausnahme || (Number(qn.baujahr) >= 2015 ? '556f_neubau' : '')), qn.faktor_ohne, markt);
          const zj = Number(qn.zieljahr);
          if (zj > jahr && zj <= jahr + 30) {
            const rate = mietsteigerungRate(qn.mietstg);
            if (rate) {
              const f = fortschreibung(rate.pct, zj - jahr);
              const vF = spanneFortschreiben(v, f);
              satz.ziel_prognose = { jahr: zj, rate, faktor: Math.round(f * 10000) / 10000, vergleich: { unten: vF.unten, mittel: vF.mittel, oben: vF.oben, ca: v.ca },
                ziel_maximum: zielMaximum(vF, br, (qn.ausnahme || (Number(qn.baujahr) >= 2015 ? '556f_neubau' : '')), qn.faktor_ohne,
                  markt ? { qm: Math.round(markt.qm * f * 100) / 100 } : null),   /* M1a · Marktmiete mit derselben Rate fortgeschrieben (v7410 nur Einordnung) */
                pfad: Number(qn.ist_qm) > 0 ? kappungsPfad({ ist_qm: Number(qn.ist_qm), vgl_qm: v.oben, rate_pct: rate.pct, wfl: Number(qn.wfl) || 0,
                  kappung_pct: Number(qn.kappung_pct) || 20, monate: (zj - jahr) * 12, erste_ab_monat: Number(qn.erste_ab_monat) || 0 }) : null };
            }
          }
        }
      } catch (e) { satz.vergleich_fehler = e.message; }
    }
    /* D6 · F-G · mit welcher Wohnungsgroesse gerechnet wurde (wfl_objekt / Wohnungszahl), damit Aufrufer sie anzeigen */
    if (qn.wfl) { satz.wfl_wohnung = Number(qn.wfl); satz.wohnungen = qn.wohnungen || 1; }
    return { status: 200, satz };
  }
}
/* v5640 · landing-dealcheck-zustand-1 · Kalibrierstand fuer Zwischenspeicher der Aufrufer (backend /market-stats/schnellcheck).
   Jede Neukalibrierung (naeherung*.json, Wertedateien, Raster unter daten-lokal) kommt nur mit einem neuen mb-backend-Image
   an, also wechselt mit ihr der Startzeitpunkt. Dazu der Stand der Naeherungsdatei. */
const MS_START = new Date().toISOString();
router.get('/mietspiegel/stand', (req, res) => {
  let p = null; try { p = msNaeherungParameter(); } catch (e) { p = null; }
  res.set('Cache-Control', 'no-store').json({ stand: MS_START + '|' + ((p && p.stand) || '') });
});

router.get('/mietspiegel', async (req, res) => {
  try { const a = await mietspiegelAntwort(req.query); res.status(a.status).json(a.satz); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

/* MT3 · 01.12.2026 (Marcel: „ein Knopf ‚Tabelle‘ und ein Modal öffnet bei dem Objekt mit der Liste“)
   GET /mietspiegel/raster?ags=&objektart=&merkmale=&lage=&ausstattung=&standardstufe=&mikrolage=&zustand=
   Vergleichsmiete der Wohnung für ein Raster Baujahr × Wohnfläche × Modernisierungspunkte. Jede Zelle ist ein Aufruf von
   mietspiegelAntwort() - dieselbe Rechnung wie /mietspiegel, keine zweite. Bei Speicherverbot oder Rechtevorbehalt liefert
   sie, was die Route ohnehin liefert (Näherung bzw. eigener Faktor), keine Tabellenzellen des Dokuments. */
/* v5660 · Marcel 02.12.2026: „die war ein bisschen größer, mit mehr Baujahren und auch mehr Größen“. Neun Baujahre (je eins
   aus den Zensus-Baujahresklassen bis 1918 … ab 2020) und sieben Wohnflächen. Gemessen auf Staging: 51 Zellen 0,09 s,
   die Zellen sind Aufrufe derselben Rechnung, also ohne eigene Last. */
const RASTER_BJ = [1915, 1935, 1955, 1970, 1980, 1990, 2000, 2010, 2020], RASTER_WFL = [35, 45, 55, 70, 85, 100, 120], RASTER_PUNKTE = [0, 8, 14, 19];
router.get('/mietspiegel/raster', async (req, res) => {
  try {
    const basis = Object.assign({}, req.query || {});
    ['baujahr', 'wfl', 'wfl_objekt', 'mod_punkte', 'zieljahr', 'ist_qm', 'markt_qm', 'markt_von', 'markt_bis', 'markt_anzahl', 'markt_umkreis_km'].forEach((k) => { delete basis[k]; });
    const zeilen = [];
    let quelle = null, etikett = null, herkunft = null, genauigkeit = null, stand = null, gemeinde = null;
    for (const bj of RASTER_BJ) {
      for (const mp of RASTER_PUNKTE) {
        if (bj >= 2015 && mp > 0) continue;   /* Neubau: Modernisierungspunkte ergeben keinen Sinn */
        const zelle = { baujahr: bj, punkte: mp, werte: [] };
        for (const wfl of RASTER_WFL) {
          const a = await mietspiegelAntwort(Object.assign({}, basis, { baujahr: String(bj), wfl: String(wfl), mod_punkte: String(mp) }), { tabelle: true });   /* M8 */
          if (a.status !== 200) return res.status(a.status).json(a.satz);
          const v = a.satz && a.satz.vergleich_wohnung;
          if (!gemeinde) gemeinde = a.satz.gemeinde || (a.satz.naeherung && a.satz.naeherung.gemeinde) || (a.satz.werte && a.satz.werte.gemeinde) || null;
          if (v && !quelle) { quelle = v.quelle; etikett = v.etikett; herkunft = v.herkunft; genauigkeit = v.genauigkeit || null; }
          if (!stand && a.satz.werte && a.satz.werte.stand) stand = a.satz.werte.stand;
          zelle.werte.push(v ? { wfl, qm: v.qm, mittel: v.mittel, unten: v.unten, oben: v.oben, ca: !!v.ca, einordnung: v.einordnung ? v.einordnung.wahl : null }
            : { wfl, qm: null, hinweis: (a.satz.werte_ende_text || (a.satz.werte && a.satz.werte.hinweise && a.satz.werte.hinweise[0]) || null) });
        }
        zeilen.push(zelle);
      }
    }
    res.json({ ags: String(basis.ags || ''), gemeinde, quelle, etikett, herkunft, genauigkeit, stand,
      baujahre: RASTER_BJ, flaechen: RASTER_WFL, punkte: RASTER_PUNKTE, zeilen });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


// landing-dealcheck-5 · GET /schnell/ort?ags=05758012 — Zusatz für den Deal-Check der Landing (Marcel 12.11.2026:
// „es gibt nichts zu den Einwohnern … angeben, ob dort eine Mietpreisbremse und Kappungsgrenze ist?").
// Nur eigene Tabellen und Dateien, kein Kontingent: Einwohnerzahl aus mb.makro_werte (Regionaldatenbank,
// Gemeinde wenn vorhanden, sonst Kreis - die Ebene steht in der Antwort), Kappungsgrenze und Mietpreisbremse
// aus lib/data/kappungsgrenzen.json (Spiegel der App-Liste, Landesverordnungen).
router.get('/schnell/ort', async (req, res) => {
  try {
    const ags = String(req.query.ags || '').replace(/\D/g, '');
    if (ags.length !== 8) return res.status(400).json({ error: 'ags (8-stellig) erforderlich' });
    const rows = await q(
      "SELECT ags, gebiet_name, jahr, wert FROM mb.makro_werte WHERE kennzahl = 'bevoelkerung' AND ags = ANY($1) AND wert > 0 ORDER BY length(ags) DESC, jahr DESC",
      [[ags, ags.slice(0, 5)]]);
    let einwohner = null;
    if (rows.length) {
      const eb = rows[0].ags, reihe = rows.filter((r) => r.ags === eb);
      const j = reihe[0], vj = reihe.find((r) => r.jahr === j.jahr - 1), f5 = reihe.find((r) => r.jahr === j.jahr - 5);
      const pct = (a, b) => (b && Number(b.wert) > 0 ? Math.round((Number(a.wert) / Number(b.wert) - 1) * 1000) / 10 : null);
      einwohner = { wert: Number(j.wert), jahr: j.jahr, ebene: eb.length === 8 ? 'gemeinde' : 'kreis', gebiet: j.gebiet_name || null,
        vorjahr_pct: pct(j, vj), fuenf_jahre_pct: pct(j, f5), stichtag: j.jahr + '-12-31' };
    }
    const k = kappungFuer(ags), b = mietpreisbremseFuer(ags);
    res.set('Cache-Control', 'public, max-age=3600').json({
      ags, einwohner,
      kappung: { pct: k.pct, herkunft: k.herkunft, pruefen: !!k.pruefen, text: k.text, url: k.url || null },
      mietpreisbremse: { gilt: b.gilt, bis: b.bis || null, pruefen: !!b.pruefen, text: b.text, url: b.url || null }
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// v3021 · JAHRESWERTE. Marcel 28.10.2026: „jedes Jahr automatisch neu ermitteln, und das
// muessen wir auch bei den Steuerdaten machen."
// GET /jahreswerte/angebotsabschlag — der Marktdurchschnitt fuer die Haupt-App (config.js
// angebotAbschlagMarkt wird daraus gefuellt). Ohne Quellennamen.
router.get('/jahreswerte/angebotsabschlag', (req, res) => {
  try { res.json(abschlagOeffentlich()); } catch (e) { res.status(500).json({ error: e.message }); }
});
// GET /indexreihen — v3026 · VPI (2020=100), Index der Nettokaltmieten (2020=100) und
// Baupreisindex (2021=100) als Monatsreihen fuer Haupt-App und Rechenkerne (als Parameter).
// Kommt aus dem Speicher (lib/indexreihen.js), nie aus GENESIS; ETag + 304, eine Stunde cachebar.
router.get('/indexreihen', (req, res) => {
  try {
    const ir = indexreihen();
    res.set('ETag', ir.etag);
    res.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    if (req.headers['if-none-match'] === ir.etag) return res.status(304).end();
    res.json(ir);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// GET /jahreswerte/stand — nur ueber den Admin-Proxy: Register (Faelligkeit je Wert) plus
// Stand der automatischen Reihen und des Angebotsabschlags aus der DB.
router.get('/jahreswerte/stand', async (req, res) => {
  try {
    const reg = jahreswerteRegister();
    const auto = await Jahreswerte.stand();
    res.json({ register: { stand: reg.stand, version: reg.version }, werte: jahreswerteStatus(reg, new Date()),
      automatisch: auto, abschlag_recherche: ABSCHLAG_RECHERCHE, abschlag_aktiv: abschlagAktive() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// POST /jahreswerte/abruf — Reihen sofort holen (sonst taeglicher Takt, alle 7 Tage).
// POST /jahreswerte/abschlag-rechnen {jahr} — Jahresrechnung des Angebotsabschlags von Hand.
router.post('/jahreswerte/abruf', async (req, res) => {
  try { res.json(await Jahreswerte.laufReihen()); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/jahreswerte/abschlag-rechnen', async (req, res) => {
  const j = Number((req.body || {}).jahr);
  if (!(j >= 2026 && j <= new Date().getFullYear())) return res.status(400).json({ error: 'jahr (ab 2026) erforderlich' });
  try { res.json(await Jahreswerte.rechneAbschlagJahr(j)); } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /zensus/check — ist die Zensus-CSV da, wie viele Kreise, welche Spalten erkannt + Beispiel.
router.get('/zensus/check', async (req, res) => {
  try {
    const s = ZensusConnector.status();
    res.json({
      ...s,
      hinweis: s.loaded
        ? (s.count + ' Kreise geladen – Zensus-Kennzahlen (Leerstand/Eigentümerquote) sind aktiv.')
        : 'Keine/leere Zensus-CSV. Datei backend/data/zensus2022_kreise.csv befüllen (siehe data/README.md).',
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /destatis/raw?ags=05758&table=12411-0014 — roher GENESIS-ffcsv (zum Parser-Justieren).
router.get('/destatis/raw', async (req, res) => {
  const r = await DestatisConnector.raw({ ags: req.query.ags, table: req.query.table });
  res.json(r);
});

// GET /destatis/find?term=Arbeitslosenquote&category=tables — gueltige Tabellencodes suchen.
router.get('/destatis/find', async (req, res) => {
  try {
    const r = await DestatisConnector.find({ term: req.query.term, category: req.query.category || 'tables' });
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /destatis/macro?ags=05758 — fuehrt die ECHTE macro()-Pipeline aus (cache-frei).
// Zeigt available + abgeleitete Metriken (Bevoelkerungstrend etc.) oder den Grund.
router.get('/destatis/macro', async (req, res) => {
  try {
    const r = await DestatisConnector.macro({ ags: req.query.ags });
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /destatis/age?ags=&table= — 18-30-Anteil + Roh-Kopf (zum Finalisieren des Parsers)
router.get('/destatis/age', async (req, res) => {
  try {
    if (req.query.table) process.env.DESTATIS_TABLE_AGE = String(req.query.table);
    const r = await DestatisConnector.ageShare18_30({ ags: req.query.ags });
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /openai/check — minimaler KI-Call mit aktuellen Settings -> finish_reason/usage/preview.
// Zeigt cache-frei, ob der KI-Bericht funktioniert oder warum er leer bleibt.
router.get('/openai/check', async (req, res) => {
  try {
    const r = await openaiSelfCheck();
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /ags?plz=32052 — Kreis-Schlüssel (AGS) zur PLZ (via OpenPLZ). Test der AGS-Auflösung.
/* === v1343 - "Wo bekomme ich diese Werte her?" =======================
   Nimmt eine PLZ oder eine AGS und sagt, was der zustaendige
   Gutachterausschuss hinterlegt hat - und wo es steht, wenn nicht.
   Antwortet IMMER mit 200 und einer Begruendung; eine Auskunft, die mit
   500 antwortet, sieht im Frontend aus wie ein kaputter Bericht. */
router.get('/quellen', async (req, res) => {
  try {
    let ags = (req.query.ags || '').replace(/\D/g, '');
    let plzInfo = null;
    if (!ags && req.query.plz) {
      plzInfo = await AgsResolver.fromPostcode(req.query.plz);
      /* v1343b: AgsResolver liefert `gemeinde_ags` und `kreis_ags` -
         ein Feld `ags` gibt es dort NICHT. Die erste Fassung las genau
         das und bekam fuer jede PLZ 'keine_ags' zurueck. Dieselbe Sorte
         Fehler wie v1144 (sachwertfaktor statt wert): der Leser prueft ein
         Feld, das der Lieferant nie gesetzt hat, und faellt still zurueck.

         Die Gemeindekennziffer hat Vorrang: das Register laeuft die
         Kaskade 8 -> 5 -> 3 -> 2 und findet mit der feineren Eingabe auch
         den Kreissatz, umgekehrt aber nicht den Gemeindesatz. */
      const _ags = plzInfo && (plzInfo.gemeinde_ags || plzInfo.kreis_ags);
      if (_ags) ags = String(_ags).replace(/[^0-9]/g, '');
    }
    if (!ags) {
      return res.json({ ags: null, grund: 'keine_ags',
        hinweis: 'Ohne Postleitzahl oder Gemeindeschlüssel lässt sich der zuständige '
          + 'Gutachterausschuss nicht bestimmen.', hinterlegt: [], fehlt: [], portale: [] });
    }
    const q = GAA.quellen({ ags });
    if (plzInfo) {
      q.plz = req.query.plz;
      q.ort = plzInfo.kreis_name || null;
      q.bundesland = plzInfo.bundesland || null;
      q.gemeinde_ags = plzInfo.gemeinde_ags || null;
    }
    res.json(q);
  } catch (e) {
    res.json({ ags: null, grund: 'fehler', hinweis: e.message,
               hinterlegt: [], fehlt: [], portale: [] });
  }
});

router.get('/ags', async (req, res) => {

  const info = await AgsResolver.fromPostcode(req.query.plz);
  res.json(info || { error: 'kein AGS gefunden für PLZ ' + (req.query.plz || '') });
});


// Zum Verifizieren: variieren die Jahreswerte -> Zeitraum-Filter wirkt. Alle gleich -> Filter ignoriert.
router.get('/geomap/timeseries', async (req, res) => {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  const offerType = req.query.type === 'Miete' ? 'Miete' : 'Kauf';
  const from = req.query.from ? parseInt(req.query.from, 10) : 2018;
  if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: 'lat und lon erforderlich' });
  const years = []; const now = new Date().getFullYear();
  for (let y = from; y <= now; y++) years.push(y);
  try {
    const series = await GeoMapConnector.timeSeries({ lat, lon, offerType, analyzedField: 'PREISPROQM', years });
    const vals = series.map((s) => s.median).filter((v) => v != null);
    const varies = new Set(vals).size > 1;
    res.json({ offerType, varies, hinweis: varies ? 'Zeitraum-Filter wirkt – Historie nutzbar.' : 'Alle Jahre gleich/leer – Datums-Parameter greift nicht, anderer Feldname nötig.', series });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


// Body: ein .dpkt-Objekt, {data,ai_analysis}, ODER ein Array (erstes Objekt wird genutzt).
// Optional { overrides: {...} } um einzelne Felder zu ueberschreiben.
router.post('/reports/from-dealpilot', async (req, res) => {
  const body = req.body || {};
  const obj = Array.isArray(body) ? body[0] : (body.object || body.dealpilot || body);
  if (!obj || typeof obj !== 'object') {
    return res.status(400).json({ error: 'Kein DealPilot-Objekt im Body (Array, {data,...} oder {object})' });
  }
  console.log('[req] POST /reports/from-dealpilot');
  try {
    const out = await runLimited(() => ReportOrchestrator.generate({ dealpilot: obj, ...(body.overrides || {}) }));
    console.log(`[req] /reports/from-dealpilot OK in ${out.took_ms}ms (ai_mode=${out.ai_mode})`);
    res.json(out);
    saveFixture(out, _uidAus(req));
  } catch (e) {
    console.error('[req] /reports/from-dealpilot FEHLER:', e.message);
    res.status(e.status || 500).json({ error: e.message });
  }
});

// GET /reports/fixtures — Liste gespeicherter Berichte (fuer den Demo-/Replay-Picker).
router.get('/reports/fixtures', async (req, res) => {
  try {
    /* v1601 · Hier stand ein SELECT ohne WHERE. Die Liste nannte
       Schluessel und ANSCHRIFT jedes gespeicherten Berichts - auch der
       fremden. Jetzt gilt dieselbe Regel wie bei /objects. */
    /* v1610 · Die Kennung kommt aus _uidAus, nicht mehr aus parseInt -
       auf Produktion ist sie eine UUID und wurde dort zu NaN. */
    const uid = _uidAus(req);
    if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
    const r = await q(
      `SELECT key,address,created_at FROM mb.report_fixtures
         WHERE key = $1 OR key LIKE $2
         ORDER BY created_at DESC LIMIT 50`,
      ['last:' + uid, uid + ':%']);
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /reports/replay?key=last — gespeicherten Bericht laden, OHNE neue API-Kosten.
router.get('/reports/replay', async (req, res) => {
  try {
    await ensureFixtures();
    /* v1601 · Hier war das Leck. 'last' war ein GLOBALER Schluessel:
       jeder angemeldete Nutzer bekam mit ?key=last den zuletzt im System
       erzeugten Bericht eines beliebigen anderen - vollstaendig, samt
       Sachwert und Ertragswert, ohne Kontingent. Der Schluessel traegt
       jetzt die Nutzerkennung, und eine fremde laesst sich nicht
       angeben: was hereinkommt, wird IMMER mit der eigenen uid
       praefixiert. */
    const uid = _uidAus(req);
    if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
    const roh = String(req.query.key || 'last');
    /* Ein mitgeschickter Praefix wird abgeschnitten, damit niemand die
       Kennung eines anderen in den Schluessel schmuggelt. Er kann aus
       Ziffern ODER einer UUID bestehen - beides faellt weg. */
    const key = (roh === 'last')
      ? ('last:' + uid)
      : (uid + ':' + roh.replace(/^[A-Za-z0-9-]{1,64}:/, ''));
    const rows = await q('SELECT result FROM mb.report_fixtures WHERE key=$1', [key]);
    if (!rows.length) return res.status(404).json({ error: 'Kein gespeicherter Bericht (key=' + key + '). Erst einen Bericht erstellen.' });
    let out = rows[0].result;
    if (typeof out === 'string') { try { out = JSON.parse(out); } catch {} }
    out._replay = true;
    res.json(out);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /reports/one?id=<report_id> — EINEN gespeicherten Bericht per market_reports.id holen. /* v895g-reportbyid */
// MUSS vor /reports/:propertyId stehen, sonst faengt die :propertyId-Route es ab.
router.get('/reports/one', async (req, res) => {
  try {
    const id = parseInt(req.query.id, 10);
    if (!id) return res.status(400).json({ error: 'id erforderlich' });
    /* v942-userbind: nur der Besitzer. 404 statt 403 -> verraet nicht, dass es die id gibt. */
    /* v1769: war parseInt() — siehe _uidAus(). */
    const uid = _uidAus(req);
    if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
    const r = await q1('SELECT id, property_id, ai_mode, payload, report_md FROM mb.market_reports WHERE id = $1 AND user_id = $2', [id, uid]);
    if (!r) return res.status(404).json({ error: 'kein Bericht (id=' + id + ')' });
    let data = r.payload;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) {} }
    /* v5340e4 · gespeicherte Berichte zeigen den Erbbaurecht-Rechenweg aus ihren teile/annahmen (kein neuer Abruf) */
    try { umfangDerStufe(data); } catch (e) { /* v6110 · Stufe 1 und 2: Quercheck (Sachwert) nicht im Umfang, auch bei alten Berichten */ }
    /* v6120 · Marcel 04.12.2026: auch gespeicherte Berichte zeigen nur das fuehrende und das stuetzende Verfahren
       (dieselbe Regel wie beim Erzeugen, lib/zwei_verfahren.js). Die Datenbank bleibt unveraendert. */
    try { if (data && data.cross_check) zweiVerfahren(data.cross_check); } catch (e) { /* Bericht bleibt wie gespeichert */ }
    try { rechenwegAnhaengen(data); } catch (e) { /* Bericht bleibt wie gespeichert */ }
    /* v5950 · ein gespeicherter Text, der einen Kaufpreis je m² „Miete“ nennt (Bericht 90), wird ohne diesen Satz ausgegeben */
    let md = r.report_md;
    try { md = ohneKaufpreisAlsMiete(r.report_md, data && data.marktkontext).text; } catch (e) { md = r.report_md; }
    res.json({ data: data, report_md: md, ai_mode: r.ai_mode, report_id: r.id, _replay: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* v966-delete
 * ────────────────────────────────────────────────────────────────────────────
 * DELETE /reports/:id?user_id=N — loescht einen Marktbericht ENDGUELTIG.
 *
 * Warum ueber property_id geloescht werden DARF: ReportOrchestrator legt je Lauf
 * eine neue Property an (blankes INSERT, kein ON CONFLICT). In der Prod-DB
 * gemessen: 10 Snapshots / 10 Properties / 10 Reports — 1:1. Ein Loeschen kann
 * die anderen Berichte desselben Objekts nicht mitreissen.
 *
 * Reihenfolge ist zwingend (keine FK hat ON DELETE CASCADE): Kinder zuerst,
 * properties zuletzt. Eine falsche Reihenfolge scheitert am Constraint und
 * loescht NICHTS — der sichere Fehlerfall.
 *
 * addresses wird NICHT angefasst: Geocoding-Cache, den sich Properties teilen.
 *
 * Der Besitz wird ZUERST bewiesen (Snapshot mit user_id). properties,
 * valuation_results, deal_scores und micro_locations tragen keinen Besitzer —
 * ohne diesen Nachweis waere die Route ein Loeschknopf fuer fremde Berichte.
 */
/* v2933 · KONTO GELOESCHT -> ALLE MARKTBERICHT-DATEN DIESES NUTZERS.
   Datenschutz-Bestandsaufnahme 23.10.2026: "Konto loeschen" in der Haupt-App
   loeschte nur die Haupt-Datenbank; Berichte, Snapshots, Wertermittlungs-
   eingaben und Potenzial-Abrufe (mit Objektanschrift) blieben hier stehen.
   Gerufen NUR vom Haupt-Backend (backend/src/routes/auth.js, DELETE /me) im
   Docker-Netz - mb-backend hat keinen Port nach aussen, und die Haupt-App
   reicht diese Route nicht durch. Der Kopf x-dp-konto-loeschen muss die
   Kennung wiederholen: ein versehentlicher Aufruf loescht nichts. */
router.delete('/nutzer/:uid', async (req, res) => {
  const uid = String(req.params.uid || '');
  if (!/^[0-9a-f-]{8,64}$/i.test(uid)) return res.status(400).json({ error: 'kennung ungueltig' });
  if (req.get('x-dp-konto-loeschen') !== uid) return res.status(400).json({ error: 'bestaetigung fehlt' });
  const client = await pool.connect();
  const del = {};
  try {
    await client.query('BEGIN');
    const pids = (await client.query(
      `SELECT property_id FROM mb.object_snapshots WHERE user_id = $1 AND property_id IS NOT NULL
       UNION SELECT property_id FROM mb.market_reports WHERE user_id = $1 AND property_id IS NOT NULL
       UNION SELECT property_id FROM mb.valuation_inputs WHERE user_id = $1 AND property_id IS NOT NULL`, [uid]
    )).rows.map((r) => r.property_id);
    const step = async (label, sql, args) => { const r = await client.query(sql, args); del[label] = r.rowCount; };
    await step('valuation_inputs', 'DELETE FROM mb.valuation_inputs WHERE user_id = $1', [uid]);
    await step('object_snapshots', 'DELETE FROM mb.object_snapshots WHERE user_id = $1', [uid]);
    await step('potenzial_abrufe', 'DELETE FROM mb.potenzial_abrufe WHERE user_id = $1', [uid]);
    await step('market_reports',   'DELETE FROM mb.market_reports   WHERE user_id = $1', [uid]);
    if (pids.length) {
      /* nur Objekte, auf die nichts anderes mehr zeigt */
      const frei = (await client.query(
        `SELECT p.id, p.address_id FROM mb.properties p WHERE p.id = ANY($1::int[])
           AND NOT EXISTS (SELECT 1 FROM mb.market_reports m WHERE m.property_id = p.id)
           AND NOT EXISTS (SELECT 1 FROM mb.object_snapshots s WHERE s.property_id = p.id)
           AND NOT EXISTS (SELECT 1 FROM mb.valuation_inputs v WHERE v.property_id = p.id)`, [pids]
      )).rows;
      const fp = frei.map((r) => r.id);
      const adr = frei.map((r) => r.address_id).filter((x) => x != null);
      if (fp.length) {
        await step('valuation_results', 'DELETE FROM mb.valuation_results WHERE property_id = ANY($1::int[])', [fp]);
        await step('deal_scores',       'DELETE FROM mb.deal_scores       WHERE property_id = ANY($1::int[])', [fp]);
        await step('micro_locations',   'DELETE FROM mb.micro_locations   WHERE property_id = ANY($1::int[])', [fp]);
        await step('properties',        'DELETE FROM mb.properties        WHERE id = ANY($1::int[])', [fp]);
      }
      if (adr.length) {
        await step('addresses', `DELETE FROM mb.addresses a WHERE a.id = ANY($1::int[])
          AND NOT EXISTS (SELECT 1 FROM mb.properties p WHERE p.address_id = a.id)`, [adr]);
      }
    }
    await client.query('COMMIT');
    console.log('[mb] Konto ' + uid.slice(0, 8) + '… geloescht:', JSON.stringify(del));
    res.json({ deleted: true, rows: del });
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch (x) {}
    console.error('[mb] Konto loeschen:', e.message);
    res.status(500).json({ error: 'loeschen fehlgeschlagen', message: e.message });
  } finally { client.release(); }
});

router.delete('/reports/:id', async (req, res) => {
  /* v1769: war parseInt(). users.id ist eine UUID — parseInt stuempelt
     sie zu ihrem Ziffernpraefix oder zu NaN, und dann sucht die Abfrage
     eine Zahl, die in der Spalte nicht steht. _uidAus() prueft auf
     Unbedenklichkeit statt auf Zahligkeit und ist seit v1601 gebaut —
     an diesen fuenf Stellen wurde es nur nicht gerufen. */
  const uid = _uidAus(req);
  if (!uid) return res.status(400).json({ error: 'user_id erforderlich' });
  const rid = parseInt(req.params.id, 10);
  if (!Number.isFinite(rid) || rid <= 0) return res.status(400).json({ error: 'report_id ungültig' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    /* Besitz-Nachweis. 404 statt 403 — verraet nicht, dass es die id gibt (wie /reports/one). */
    const own = await client.query(
      'SELECT id, property_id FROM mb.object_snapshots WHERE report_id = $1 AND user_id = $2',
      [rid, uid]
    );
    if (!own.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'kein Bericht (id=' + rid + ')' });
    }
    const pid = own.rows[0].property_id;

    const del = {};
    const step = async (label, sql, args) => {
      const r = await client.query(sql, args);
      del[label] = r.rowCount;
    };

    await step('object_snapshots', 'DELETE FROM mb.object_snapshots WHERE report_id = $1 AND user_id = $2', [rid, uid]);
    await step('market_reports',   'DELETE FROM mb.market_reports   WHERE id = $1 AND user_id = $2',        [rid, uid]);
    if (pid != null) {
      await step('valuation_results', 'DELETE FROM mb.valuation_results WHERE property_id = $1', [pid]);
      await step('deal_scores',       'DELETE FROM mb.deal_scores       WHERE property_id = $1', [pid]);
      await step('micro_locations',   'DELETE FROM mb.micro_locations   WHERE property_id = $1', [pid]);
      await step('properties',        'DELETE FROM mb.properties        WHERE id = $1',          [pid]);
    }

    await client.query('COMMIT');
    console.log('[mb] report ' + rid + ' geloescht (user ' + uid + '):', JSON.stringify(del));
    res.json({ deleted: true, report_id: rid, property_id: pid, rows: del });
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch (x) {}
    console.warn('[mb] delete report ' + rid + ' fehlgeschlagen:', e.message);
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

// GET /reports/:propertyId — letzten Bericht zu einem Objekt holen
router.get('/reports/:propertyId', async (req, res) => {
  const r = await q1(
    'SELECT * FROM mb.market_reports WHERE property_id = $1 ORDER BY id DESC LIMIT 1',
    [parseInt(req.params.propertyId, 10)]
  );
  if (!r) return res.status(404).json({ error: 'kein Bericht' });
  res.json(r);
});

// GET /market/location?lat=&lon=&radius=&type=&listing=
router.get('/market/location', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: 'lat/lon erforderlich' });
    const ref = {
      lat, lon,
      property_type: req.query.type || null,
      living_area: req.query.area ? parseFloat(req.query.area) : null,
      build_year: req.query.year ? parseInt(req.query.year, 10) : null,
    };
    const listing = req.query.listing === 'miete' ? 'miete' : 'kauf';
    const stats = await MarketAnalysisService.comparables(ref, listing);
    res.json(stats);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* v7280 · Marcel 10.12.2026 (Abnahme wohnung_bewerten): Angebotsmieten kostenlos in die Vergleichstabelle des Connectors,
   ohne Marktbericht und ohne Kontingent. NUR die Kennzahl (Median, Quartile, Zahl der Angebote, Umkreis), keine Einzelangebote
   (listings 0), kein Quellenname in der Antwort. Derselbe Weg wie der Bericht (marketLevel, Cache je Objekt-Signatur). */
function protokolliereMieteV7280(s, ref) { import('../services/AngebotMieteService.js').then((m) => m.protokolliereMiete(s, ref)).catch(() => {}); }
router.get('/markt/angebotsmiete', async (req, res) => {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  if (!isFinite(lat) || !isFinite(lon)) return res.status(400).json({ error: 'lat und lon erforderlich' });
  const ref = { lat, lon, property_type: String(req.query.type || 'etw').slice(0, 20),
    living_area: parseFloat(req.query.area) > 0 ? parseFloat(req.query.area) : null,
    build_year: parseInt(req.query.year, 10) > 1500 ? parseInt(req.query.year, 10) : null,
    ags: /^\d{8}$/.test(String(req.query.ags || '')) ? String(req.query.ags) : null };
  try {
    const s = await MarketAnalysisService.marketLevel(ref, 'miete', { listings: 0 });
    protokolliereMieteV7280(s, ref);   /* Messung je Abruf wie im Bericht (AngebotMieteService, nur Kennzahl, entdoppelt) */
    const ok = s && s.median_per_sqm > 0 && s.source !== 'seed_demo';
    res.json(ok ? { verfuegbar: true, median_eur_qm: s.median_per_sqm, q25_eur_qm: s.q25_per_sqm, q75_eur_qm: s.q75_per_sqm,
      anzahl: s.sample_size || null, umkreis_m: s.used_radius_m || null, zeitfenster_monate: s.zeitfenster_monate || null }
      : { verfuegbar: false });
  } catch (e) { res.json({ verfuegbar: false }); }
});

// GET /comparables/:propertyId
router.get('/comparables/:propertyId', async (req, res) => {
  const p = await q1('SELECT * FROM mb.properties WHERE id = $1', [parseInt(req.params.propertyId, 10)]);
  if (!p) return res.status(404).json({ error: 'unbekanntes Objekt' });
  const ref = { lat: p.lat, lon: p.lon, property_type: p.property_type, living_area: p.living_area, build_year: p.build_year };
  const [kauf, miete] = await Promise.all([
    MarketAnalysisService.comparables(ref, 'kauf'),
    MarketAnalysisService.comparables(ref, 'miete'),
  ]);
  res.json({ kauf, miete });
});

// GET /rent-analysis/:propertyId
router.get('/rent-analysis/:propertyId', async (req, res) => {
  const p = await q1('SELECT * FROM mb.properties WHERE id = $1', [parseInt(req.params.propertyId, 10)]);
  if (!p) return res.status(404).json({ error: 'unbekanntes Objekt' });
  const stats = await MarketAnalysisService.rentLevel({ lat: p.lat, lon: p.lon, property_type: p.property_type, living_area: p.living_area, build_year: p.build_year });
  res.json(stats);
});

// GET /micro/:propertyId
router.get('/micro/:propertyId', async (req, res) => {
  const p = await q1('SELECT * FROM mb.properties WHERE id = $1', [parseInt(req.params.propertyId, 10)]);
  if (!p) return res.status(404).json({ error: 'unbekanntes Objekt' });
  const micro = await MicroLocationService.analyze(p.lat, p.lon, 2000);
  res.json(micro);
});

// GET /umfeld?lat=&lon= — v5130 · KK6 · Umfeld fuer den Eigennutzer-Check: naechster Supermarkt, Baecker, Apotheke,
// Arzt, Kita, Grundschule, weiterfuehrende Schule, Bus und Bahn, Bahnhof, Park, Autobahnauffahrt (OSM/Overpass, 30 Tage Speicher).
router.get('/umfeld', async (req, res) => {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return res.status(400).json({ error: 'lat und lon erforderlich' });
  res.json(await UmfeldService.analyze(lat, lon));
});

// GET /geocode?address=
router.get('/geocode', async (req, res) => {
  if (!req.query.address) return res.status(400).json({ error: 'address erforderlich' });
  const g = await GeocodingService.geocode(req.query.address);
  if (!g) return res.status(404).json({ error: 'nicht geokodierbar (Geoapify-Key fehlt?)' });
  res.json(g);
});

/* hinterland-1 · GET /hinterland/vorschlag?plz=&ort=&ags=&brw=&art=garten|teilflaeche|verpachtet
   Vorschlag fuer den Wertansatz Hinterland (lib/hinterland.js, EINE Stelle). Die AGS kommt aus der Anfrage oder aus
   PLZ/Ort (Gemeinde, wenn eindeutig, sonst Kreis). Schreibt nichts; uebernommen wird im Reiter Objekt per Klick. */
router.get('/hinterland/vorschlag', async (req, res) => {
  try {
    const kurz = (x) => String(x == null ? '' : x).slice(0, 80);
    let ags = kurz(req.query.ags).replace(/\D/g, '');
    const plz = kurz(req.query.plz).replace(/\D/g, '').slice(0, 5);
    if (!ags && /^\d{5}$/.test(plz)) {
      const gem = await AgsResolver.gemeindeEindeutig(plz, kurz(req.query.ort)).catch(() => null);
      ags = String((gem && (gem.ags || gem.gemeinde_ags)) || '').replace(/\D/g, '');
      if (!ags) { const k = await AgsResolver.fromPostcode(plz).catch(() => null); ags = String((k && k.kreis_ags) || '').replace(/\D/g, ''); }   /* Kreis: die erste Gemeinde der PLZ ist bei Misch-PLZ geraten */
    }
    const brw = Number(String(req.query.brw || '').replace(',', '.'));
    res.json(hinterlandVorschlag({ ags: ags || null, brw_eur_qm: Number.isFinite(brw) && brw > 0 ? brw : null, art: kurz(req.query.art) }));
  } catch (e) {
    res.json({ verfuegbar: false, grund: 'fehler', hinweis: 'Der Vorschlag ist gerade nicht verfügbar.' });
  }
});

/* flurstueck-1 · GET /flurstueck?lat=&lon=&land=NW&strasse=&hnr= — Gemarkung, Flur, Flurstueck aus dem offenen
   ALKIS-Dienst des Landes (lib/flurstueck.js). Vorschlag fuer den Reiter Objekt, nie Eigentuemerangaben. */
router.get('/flurstueck', async (req, res) => {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  if (isNaN(lat) || isNaN(lon)) return res.status(400).json({ error: 'lat und lon erforderlich' });
  const kurz = (v) => (v == null ? null : String(v).slice(0, 80).trim() || null);
  try {
    res.json(await flurstueckZurKoordinate(lat, lon, { land: kurz(req.query.land), strasse: kurz(req.query.strasse), hnr: kurz(req.query.hnr) }));
  } catch (e) {
    res.json({ verfuegbar: false, grund: 'dienst_aus', hinweis: WEG_FLURSTUECK });
  }
});

// POST /import/offers — CSV-Import (JSON-Array von Angeboten)
// Body: { offers: [ {listing_type,property_type,postcode,city,lat,lon,living_area,
//                    rooms,build_year,condition,energy_class,price,offer_date} ] }
router.post('/import/offers', async (req, res) => {
  const offers = (req.body && req.body.offers) || [];
  if (!Array.isArray(offers) || !offers.length) return res.status(400).json({ error: 'offers[] erforderlich' });
  let n = 0;
  for (const o of offers) {
    const pps = o.price_per_sqm || (o.price && o.living_area ? o.price / o.living_area : null);
    await q(
      `INSERT INTO mb.offers
        (source_code,listing_type,property_type,postcode,city,lat,lon,geom,
         living_area,rooms,build_year,condition,energy_class,price,price_per_sqm,offer_date)
       VALUES ('csv_import',$1,$2,$3,$4,$5,$6, ST_SetSRID(ST_MakePoint($6,$5),4326),
         $7,$8,$9,$10,$11,$12,$13,$14)`,
      [o.listing_type, o.property_type || null, o.postcode || null, o.city || null,
       o.lat, o.lon, o.living_area || null, o.rooms || null, o.build_year || null,
       o.condition || null, o.energy_class || null, o.price || null, pps, o.offer_date || null]
    );
    n++;
  }
  res.json({ imported: n });
});

// POST /import/dealpilot — DealPilot-Objekte als Vergleichsdaten importieren
// Body: { objects: [ {kp,nkm,wfl,plz,ort,str,hnr,baujahr,objart,...} ] }
//   ODER Backend-Form: { objects: [ {id, data:{...}} ] }
//   ODER direkt ein Array im Body.
router.post('/import/dealpilot', async (req, res) => {
  let objects = req.body && req.body.objects;
  if (!objects && Array.isArray(req.body)) objects = req.body;
  if (!Array.isArray(objects) || !objects.length) {
    return res.status(400).json({ error: 'objects[] erforderlich (DealPilot-Objekte)' });
  }
  console.log(`[import] dealpilot: ${objects.length} Objekte`);
  try {
    const out = await DealPilotImportService.importObjects(objects);
    console.log(`[import] dealpilot fertig: ${out.imported} importiert, ${out.offers_created} Angebote, ${out.skipped} übersprungen`);
    res.json(out);
  } catch (e) {
    console.error('[import] dealpilot FEHLER:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// GET /stats/offers — Übersicht für Sanity-Check
router.get('/stats/offers', async (req, res) => {
  const rows = await q(
    `SELECT city, listing_type, COUNT(*)::int AS n, ROUND(AVG(price_per_sqm)::numeric,2) AS avg_sqm
     FROM mb.offers GROUP BY city, listing_type ORDER BY city, listing_type`
  );
  res.json(rows);
});

/* ═══ v1851 · POST /ausstattung/vorschlag ═══════════════════════════════
 *
 * Body: { eq: { eq_walls, eq_roof, eq_windows, eq_bath, eq_guest_wc,
 *               eq_heating, eq_floor, eq_energie } }
 * Antwort: { gewerke: {aussenwaende: 2, …}, herkunft, hinweise, anzahl }
 *
 * NUR LESEN, kein Kontingent. Die Gewerke-Tabelle im Reiter Objekt zeigt
 * den Standardstufen-Vorschlag gestrichelt — und holt ihn HIER, aus
 * derselben Tabelle (ausstattung_stufen.js), die der Bericht nimmt.
 * Ein zweiter Satz Zuordnungen im Frontend wäre ein zweiter Rechenkern.
 */
router.post('/ausstattung/vorschlag', async (req, res) => {
  try {
    const { ableiten, zusammenfuehren } = await import('../lib/ausstattung_stufen.js');
    const { standardstufeAusGewerken, WAEGUNGSANTEILE_EFH } = await import('../lib/anlage2.js');
    const eq = (req.body && req.body.eq) || {};
    const eigene = (req.body && req.body.gewerke) || {};
    /* gewerke-praxis-1 (v6720) · Baujahr und Modernisierung je Gewerk: dieselben Jahresregeln wie im Bericht */
    const kx = (req.body && req.body.kontext && typeof req.body.kontext === 'object') ? req.body.kontext : null;
    const av = ableiten(eq, kx ? { baujahr: kx.baujahr, stichjahr: new Date().getFullYear(), mod: kx.mod || {} } : null);
    /* Die eigene Angabe gewinnt, der Vorschlag fuellt nur Leeres - dieselbe
       Regel wie im Orchestrator. Die Standardstufe des Gebaeudes kommt aus
       anlage2.js (volle 100 Anteile), sonst nur ein gewogener ROHWERT mit
       Abdeckung - gekennzeichnet, nie als Stufe verkauft. */
    const zus = zusammenfuehren(eigene, av.gewerke || {});
    const ges = standardstufeAusGewerken(zus.gewerke || {});
    let roh = null, deckung = 0;
    { let s = 0, g = 0;
      for (const [k, w] of Object.entries(WAEGUNGSANTEILE_EFH)) { const v = Number(zus.gewerke && zus.gewerke[k]); if (v >= 1 && v <= 5) { s += v * w; g += w; } }
      if (g > 0) { roh = Math.round((s / g) * 100) / 100; deckung = g; } }
    res.json({ gewerke: av.gewerke || {}, herkunft: av.herkunft || {}, hinweise: av.hinweise || [], anteile: av.anteile || {},
               anzahl: av.anzahl || Object.keys(av.gewerke || {}).length, stufe: 'D',
               zusammen: zus.gewerke || {}, woher: zus.woher || {},
               standardstufe: ges.stufe, standardstufe_roh: roh, abdeckung_pct: deckung, grund: ges.grund || null });
  } catch (e) {
    res.status(500).json({ error: 'vorschlag_fehlgeschlagen', message: e.message });
  }
});

/* ═══ v1846 · POST /wertparameter/zinssatz ═══════════════════════════════
 *
 * Body: { object }  — ein DealPilot-Objekt, wie es /reports/from-dealpilot
 * bekommt. Antwort: der amtliche Liegenschaftszinssatz samt Stufe und
 * Herkunft, dazu die Restnutzungsdauer nach Anlage 2 ImmoWertV.
 *
 * NUR LESEN. Kein Bericht, kein Kontingent, keine Websuche. Gebaut fuer
 * die Kaufpreisaufteilung nach Jacoby im Haupt-Backend: der Rechenkern
 * liegt dort, der Zins liegt hier — und keiner baut den anderen nach.
 *
 * Objektart, Einheiten, Baujahr und Adresse kommen durch DENSELBEN Mapper
 * wie beim Bericht (v1839) — damit ein Geschaeftshaus hier dasselbe
 * bekommt wie dort: kein Wohn-Zins fuer Gewerbe.
 */
router.post('/wertparameter/zinssatz', async (req, res) => {
  try {
    const obj = (req.body && req.body.object) || {};
    const m = DealPilotObjectMapper.reportInput(obj);
    const d = (obj && obj.data) || obj;
    const plz = String(d.plz || '').trim();
    if (!plz) return res.json({ verfuegbar: false, grund: 'Keine Postleitzahl am Objekt.' });
    if (!m.property_type || m.property_type === 'gewerbe' || m.property_type === 'garage') {
      return res.json({ verfuegbar: false,
        grund: m.property_type ? 'Fuer gewerbliche Objekte liegt kein Liegenschaftszinssatz fuer Wohnnutzung vor.'
                               : 'Objektart nicht erkannt.' });
    }
    const agsInfo = await AgsResolver.fromPostcode(plz).catch(() => null);
    const ags = agsInfo && agsInfo.kreis_ags;
    if (!ags) return res.json({ verfuegbar: false, grund: 'Kein Gemeindeschluessel zur Postleitzahl ' + plz + '.' });
    /* v2357 · DIE GEMEINDE, NICHT NUR DER KREIS. Hier fragte alles mit der
       5-stelligen Kreiskennzahl; das Register fuehrt Saetze kreisfreier
       Staedte und eigener Ausschuesse aber unter der 8-stelligen Gemeinde-AGS,
       und die Kaskade sucht nur nach OBEN (8 -> 5 -> 3 -> 2). Gemessen an der
       Westerfeldstr. 140, Bielefeld: Sachwertfaktor „kein Ausschuss
       hinterlegt", obwohl unter 05711000 ein Satz des Bielefelder Ausschusses
       liegt (fuer ein MFH richtig: „nur fuer Ein-/Zweifamilienhaeuser
       abgeleitet"). Ist die PLZ eindeutig einer Gemeinde zugeordnet, gilt
       deren AGS; sonst bleibt es beim Kreis. Der Bericht selbst rechnet schon
       so (ReportOrchestrator, gemeindeEindeutig). */
    const _gem = await AgsResolver.gemeindeEindeutig(plz, d.ort || d.city || null).catch(() => null);
    const agsFein = (_gem && _gem.gemeinde_ags) || ags;

    /* v2401a · die genaue Hausart wie im Bericht (ReportOrchestrator, v2381): mit „haus" fiel
       § 256 hier auf den MFH-Satz 4,0 % (gemessen Erfurt EFH), der Bericht rechnete 2,5 %. */
    const _zObjekt = { objart: d.objart, baujahr: m.build_year, einheiten: m.units,
                wohnungen_im_gebaeude: m.wohnungen_im_gebaeude || null,   /* v3945 */
                haustyp: d.haustyp, nutzung: d.nutzungsart, lage: m.lage || d.lage || null };   /* v5880 · Feld Wohnlage (vgf_wohnlage) */
    let p = await WertParameterService.hole({
      typ: 'lzs', ags: String(agsFein), objektart: m.property_subtype || m.property_type, anzahlWe: m.units || null,
      objekt: _zObjekt
    });
    if (!p || p.wert == null) {
      return res.json({ verfuegbar: false, grund: (p && (p.rueckfrage || p.hinweis)) || 'Kein Zinssatz ermittelbar.',
        ausschuss: p && p.quelle });
    }
    /* RND nach Anlage 2: Gesamtnutzungsdauer aus dem Register, sonst die
       Tabelle der ImmoWertV. Eine Restnutzungsdauer wird abgeleitet, nicht
       aus einer fertigen Zahl umgerechnet (v1338). */
    const gndJ = (p.modellansaetze && (p.modellansaetze.gnd_jahre || p.modellansaetze.gesamtnutzungsdauer_jahre || p.modellansaetze.gnd))
                 || iwGnd(m.property_type);
    /* ══ v1965 · DIE DRITTE ABLEITUNG DERSELBEN ZAHL ═══════════════════

       Hier stand:

         const rr = iwRnd(gndJ, m.build_year, 'bestand', new Date().getFullYear());

       Das ist ein DRITTER Weg zur Restnutzungsdauer. CLAUDE.md fuehrt als
       Doktrin: „Eine Restnutzungsdauer fuer alle Verfahren", und seit
       v1816 liegt sie in `lib/rnd-einheitlich.js`. Der Bericht fragt
       dort. Dieser Endpunkt fragte `immowertv.js`.

       GEMESSEN am 08.10.2026 an Parkstr. 9 in Bad Oeynhausen
       (Baujahr 1905, GND 80, also Alter 121):

         Endpunkt   iwRnd           ->  jahre 0   (linear, max(0, 80-121))
         Bericht    rnd-einheitlich ->  10        (RND_MIN greift)
         Frontend   calcPunktraster ->  nicht anwendbar (Scheitel bei 84)

       Drei Wege, drei Zahlen fuer dasselbe Gebaeude.

       ZWEI WEITERE FEHLER steckten in denselben vier Zeilen:

       1. `iwRnd` nimmt die Modernisierungspunkte als FUENFTES Argument
          (`opt.mod_punkte`) - es wurde nie uebergeben. Anlage 2 konnte an
          diesem Endpunkt also GAR NICHT greifen, auch nicht bei 20
          Punkten. Die Zeile „mit N Modernisierungspunkten rechnet der
          Bericht nach Anlage 2 neu" stand in der Oberflaeche und war an
          dieser Stelle unwahr.

       2. Die Auslieferung lautete `Number(rndJ) || null`. Eine ECHTE
          Null - rechnerisch aufgebrauchte Nutzungsdauer, ein Befund - 
          wurde damit zu `null` und in der Oberflaeche zu einem
          Gedankenstrich. CLAUDE.md warnt genau davor: nie ein
          `||`-Rueckfall auf einem Wert, der 0 sein darf.

       > Marcel sah deshalb bei Parkstr. 9 eine leere Zelle und fragte,
       > wo er etwas eintragen muss. Die Antwort war: nirgends - die Zahl
       > war da und ging auf dem Weg verloren.

       Jetzt fragt der Endpunkt denselben Kern wie der Bericht und liefert
       die Herkunft mit. `iwRnd` bleibt importiert, weil `iwGnd` aus
       derselben Datei kommt und andere Routen sie nutzen. */
    const _rndRef = Object.assign({}, m, {
      mod_punkte: m.mod_punkte != null ? m.mod_punkte
        : (d.mod_punkte != null && d.mod_punkte !== '' ? Number(d.mod_punkte) : null)
    });
    let rndJ = null, rndHerkunft = null;
    try {
      rndHerkunft = restnutzungsdauerEinheitlich(_rndRef, gndJ);
      rndJ = rndHerkunft && rndHerkunft.rnd != null ? rndHerkunft.rnd : null;
    } catch (e) { rndJ = null; rndHerkunft = null; }
    /* v2401 · Stufe N (DealPilot-Formel) haengt an der Restnutzungsdauer. Die erste
       Abfrage oben kannte sie noch nicht und rechnete mit der mittleren RND der
       Objektart - der Bericht rechnet mit der RND des Objekts. Ohne diese zweite
       Abfrage zeigten Reiter und Bericht fuer dasselbe Objekt zwei Zinssaetze. */
    if (p && p.stufe === 'N' && rndJ != null && Number.isFinite(Number(rndJ))) {
      try {
        const p2 = await WertParameterService.hole({
          typ: 'lzs', ags: String(agsFein), objektart: m.property_subtype || m.property_type, anzahlWe: m.units || null,
          objekt: { ..._zObjekt, restnutzungsdauer: Number(rndJ) } });
        if (p2 && p2.wert != null) p = p2;
      } catch (e) { /* bleibt bei der ersten Antwort */ }
    }

    /* v1851 · Die Automatik-Leiste im Reiter Objekt zeigt neben dem Zins auch,
       ob der Ausschuss SACHWERTFAKTOREN fuehrt. Der Faktor selbst haengt am
       vorlaeufigen Sachwert (§ 21 Abs. 3) und entsteht erst im Bericht -
       hier steht nur die QUELLE: fuehrt der Ausschuss eine Tabelle, oder
       endet dort die Rechnung. Dazu der Baupreisindex, der heute noch eine
       Konstante ist (Backlog B1) - und als solche benannt wird. */
    let swfQuelle = null;
    try {
      const r = GAA.sachwertfaktor({ ags: String(agsFein), objektart: m.property_type, sachwert_eur: null,
                                     baujahr: m.build_year, rnd_jahre: rndJ });
      /* Gemessen an Huellhorst/ETW: ohne Sachwert kommt `objektart_nicht_abgeleitet`
         mit ausschuss null zurueck — das ist KEINE Tabelle. Verfuegbar heisst:
         der Leser nennt einen Ausschuss oder sagt selbst verfuegbar. */
      /* v1852, Bismarckstr. 27 Detmold: der Ausschuss Lippe IST hinterlegt,
         leitet aber nur fuer EZFH ab (grund objektart_nicht_abgeleitet) —
         ein genannter Ausschuss ist also noch keine Tabelle fuer DIESE Art. */
      swfQuelle = r ? { verfuegbar: !!r.verfuegbar || (!!r.ausschuss && !r.grund),
                        ausschuss: r.ausschuss || null, grund: r.grund || null, hinweis: r.hinweis || null,
                        quelle: r.quelle || null, quelle_url: r.quelle_url || null, jahrgang: r.berichtsjahr || r.jahrgang || null }
                    : null;
    } catch (e) { swfQuelle = { verfuegbar: false, grund: e.message }; }
    /* v2282 · Umrechnungskoeffizient Grundstuecksgroesse: fuehrt der Ausschuss
       (oder ein amtlicher Landeswert) einen, und gilt er fuer diese Objektart?
       Die Zahl selbst entsteht erst im Bericht (Flaeche gegen Bezugsgroesse). */
    let ukQuelle = null;
    try {
      const UKF = await import('../lib/umrechnung_flaeche.js');
      const _ukArt = m.property_subtype || m.property_type;   /* v2359 */
      const s = UKF.satzFuer(String(agsFein), _ukArt);
      if (s) {
        const g = s.geltungsbereich || {}, art = UKF.artSchluessel(_ukArt);
        const sperre = s.vollstaendig === false || !!s.warum_kein_wert;
        const anwendbar = !sperre && !((g.objektarten_ausgeschlossen || []).indexOf(art) >= 0
          || (g.objektarten && art && g.objektarten.indexOf(art) < 0));
        const f = s.formel || {};
        ukQuelle = { verfuegbar: !sperre, anwendbar, ebene: s.ebene || null,
          ausschuss: s.gaa_name || null, quelle_url: s.quelle_url || null, jahrgang: s.berichtsjahr || null,
          form_text: f.form === 'flaeche_eins' ? 'kein Einfluss (1,00)' : f.form === 'flaeche_funktion' ? 'Formel vorhanden' : 'Tabelle vorhanden',
          hinweis: sperre ? (s.warum_kein_wert || null)
            : (!anwendbar ? 'Der Ausschuss führt Umrechnungskoeffizienten nur für ' + (g.nutzung || 'den Regelfall')
              + ' — für diese Objektart nicht. ' + (g.ausserhalb_weg ? 'Ansprechpartner: ' + g.ausserhalb_weg + '.' : '') : null) };
      } else {
        ukQuelle = { verfuegbar: false, anwendbar: false, hinweis: null };
      }
      /* v2358 · Greift im Bericht die DealPilot-Formel (Stufe N seit v2401)? Dieselben
         Bedingungen wie im ReportOrchestrator: kein Registersatz oder eine
         Sperre ohne andere Regel des Ausschusses, Objektart aus dem
         abgeleiteten Segment. Die Geschosszahl der Zone kennt erst der
         Bericht (BORIS) - deshalb „im Bericht, wenn die Zone bis II
         Vollgeschosse hat". */
      try {
        const _art = UKF.artSchluessel(_ukArt);
        const _frei = !s || ((s.vollstaendig === false || !!s.warum_kein_wert)
          && !UKF.sperreSchliesstNaeherungAus(s.warum_kein_wert, s.sperre_grund))
          /* v2362: beim MFH gilt zuerst die oertliche Tabelle (uebertragen), die Formel nur ohne sie */
          || (_art === 'mfh' && ukQuelle && ukQuelle.verfuegbar && !ukQuelle.anwendbar
              && !((s.geltungsbereich || {}).objektarten || []).some((a) => ['efh', 'zfh', 'dhh', 'rh'].indexOf(a) >= 0));
        if (_art === 'mfh' && ukQuelle && ukQuelle.verfuegbar && !ukQuelle.anwendbar && !_frei) {
          ukQuelle.uebertragen = true;
          ukQuelle.naeherung = true;
          ukQuelle.naeherung_text = 'Im Bericht: die Tabelle des Ausschusses, auf das Mehrfamilienhaus übertragen '
            + '(keine amtliche Angabe für diese Objektart).';
        }
        const _segment = ['efh', 'zfh', 'dhh', 'rh', 'mfh'].indexOf(_art) >= 0;
        const _minden = String(agsFein).startsWith('05770');
        if (_frei && _segment && !_minden) {
          ukQuelle.naeherung = true;
          ukQuelle.naeherung_text = 'Im Bericht: abgeleitet aus der DealPilot-Formel (Näherung aus den amtlichen '
            + 'Tabellen der Gutachterausschüsse' + (_art === 'mfh' ? ', vom individuellen Wohnungsbau auf das Mehrfamilienhaus übertragen' : '')
            + '), wenn die Bodenrichtwertzone bis zwei Vollgeschosse hat.';
        }
      } catch (e) { /* nur Auskunft */ }
    } catch (e) { ukQuelle = null; }
    const { baupreisindexHeute } = await import('../services/CrossCheckService.js');   /* v2996 */
    /* v5880 · Befund 4 Testreihe B: staffelt der Ausschuss den Zins nach Lage (Frankfurt: MFH sehr gut, gehoben,
       mittel, einfach), nennt die Auskunft die Stufen, auch wenn eine gewaehlt ist. Der Reiter Objekt blendet damit
       das Feld Wohnlage ein. Wert = Schluessel der Zweigwahl (lib/zweigwahl.js), Text lesbar aus dem Register. */
    const wohnlage = (() => {
      try {
        const saetze = regFindeLage('liegenschaftszinssatz', String(agsFein)) || [];
        const rf = p.rueckfrage && (p.rueckfrage.fehlt === 'lage' || p.rueckfrage.grund === 'lage') ? p.rueckfrage : null;
        let werte = rf ? (rf.auswahl || []).map(String) : [];
        let gewaehlt = null;
        const mm = !rf && p.zweig ? /^(.*)_lage_([a-z_]+)$/.exec(String(p.zweig)) : null;
        if (mm) {
          gewaehlt = mm[2];
          werte = saetze.map((s) => String(s.zweig || '')).filter((z) => z.indexOf(mm[1] + '_lage_') === 0).map((z) => z.slice(mm[1].length + 6));
        } else if (!rf && p.lage && p.zweig) {
          gewaehlt = String(p.lage);
          werte = (regLagenFuer('liegenschaftszinssatz', String(agsFein), p.zweig) || []).map(String);
        }
        werte = [...new Set(werte)].filter(Boolean);
        if (!werte.length) return null;
        const W = ['sehr_gut', 'sehr_einfach', 'gehoben', 'zentral', 'mittel', 'einfach', 'gut', 'bevorzugt', 'normal', 'maessig', 'schlecht'];
        const lesbar = (c) => {
          const s = saetze.find((x) => String(x.zweig || '').slice(-(c.length + 6)) === '_lage_' + c);
          const g = s && s.geltungsbereich && s.geltungsbereich.lage;
          if (g && !/_/.test(g)) return String(g);
          let rest = c; const teile = [];
          while (rest) {
            const w = W.find((x) => rest === x || rest.indexOf(x + '_') === 0);
            if (!w) { teile.push(rest.replace(/_/g, ' ')); break; }
            teile.push(w.replace(/_/g, ' ')); rest = rest.slice(w.length + 1);
          }
          return teile.join(' / ');
        };
        return { noetig: !!rf, gewaehlt, stufen: werte.map((c) => ({ wert: c, text: lesbar(c) })) };
      } catch (e) { return null; }
    })();

    res.json({
      verfuegbar: true,
      wert_pct: Number(p.wert), stufe: p.stufe || null, quelle: p.quelle || null,
      quelle_url: p.quelle_url || null, zweig: p.zweig || null, lage: p.lage || null,
      wohnlage,   /* v5880 */
      berichtsjahr: p.berichtsjahr || null, stichtag: p.stichtag || null,
      ausschuss: p.quelle || null,
      /* v2401 · Herkunft im Klartext (Ebene, Etikett, Weg zum Ausschuss) - auch fuer N */
      zins_herkunft: (() => { try { return zinsHerkunft(WertParameterService.mitQuelle(p, String(agsFein), 'liegenschaftszinssatz')); } catch (e) { return null; } })(),
      formel: p.stufe === 'N' ? (p.formel || null) : null,
      hinweis: p.stufe === 'N' ? (p.hinweis || null) : undefined,
      gnd_jahre: Number(gndJ) || null,
      /* v1965: erst auf ABWESENHEIT pruefen, dann rechnen. `rnd_jahre: 0`
         ist ein Befund und kein fehlender Wert. */
      rnd_jahre: (rndJ == null || !Number.isFinite(Number(rndJ))) ? null : Number(rndJ),
      rnd_quelle: (rndHerkunft && rndHerkunft.quelle) || null,
      rnd_grund: (rndHerkunft && rndHerkunft.grund) || null,
      rnd_hinweis: (rndHerkunft && rndHerkunft.hinweis) || null,
      gnd_quelle: (p.modellansaetze && (p.modellansaetze.gnd_jahre || p.modellansaetze.gesamtnutzungsdauer_jahre || p.modellansaetze.gnd)) ? 'register' : 'anlage1',
      sachwertfaktor_quelle: swfQuelle,
      uk_flaeche_quelle: ukQuelle,   /* v2282 */
      /* v2361 · fuehrt der Ausschuss eine WGFZ-Umrechnung fuer diese Objektart? */
      wgfz_quelle: await (async () => {
        try {
          const WG = await import('../lib/umrechnung_wgfz.js');
          const UKF2 = await import('../lib/umrechnung_flaeche.js');
          const s = WG.satzFuer(String(agsFein), m.property_subtype || m.property_type);
          if (!s || s.vollstaendig === false || s.warum_kein_wert) return null;
          const arten = (s.geltungsbereich || {}).objektarten || [];
          if (arten.length && arten.indexOf(UKF2.artSchluessel(m.property_subtype || m.property_type)) < 0) return null;
          return { verfuegbar: true, ausschuss: s.gaa_name || s.ausschuss || null, quelle_url: s.quelle_url || null,
            seite: s.seite || null, jahrgang: s.jahrgang || s.berichtsjahr || null };
        } catch (e) { return null; }
      })(),
      /* v3293 · Marcel 11.11.2026: „Wir haben oft ‚WGFZ fehlt'." Ohne eingetragene WGFZ
         zeigt der Reiter die abgeleitete (dieselbe Rechnung wie der Bericht, Stufe N). */
      wgfz_abgeleitet: await (async () => {
        try {
          if (Number(m.wgfz_objekt) > 0) return null;
          const WG = await import('../lib/umrechnung_wgfz.js');
          return WG.wgfzAbleitung({ objektart: m.property_subtype || m.property_type, plot_area: m.plot_area,
            bgf: m.bgf, living_area: m.living_area, nhk_typ: m.nhk_typ, ags: String(agsFein) });
        } catch (e) { return null; }
      })(),
      baupreisindex: baupreisindexHeute(),
      objektart: m.property_type, ags: String(agsFein)
    });
  } catch (e) { res.status(500).json({ verfuegbar: false, grund: e.message }); }
});

/* ══ v2430 · POST /potenzial — Ertragswert je Stufe (Bestand · Mieterhöhung · Zielbild) ══
 * Marcel 19.10.2026. Die Basis kommt aus DEMSELBEN Weg wie der Bericht Stufe 3
 * (ReportOrchestrator mit nurWertBasis: endet nach dem Quercheck, kein Eintrag in
 * mb.properties/mb.market_reports, keine Mikrolage, keine KI). PotenzialService ruft
 * denselben Kern mit getauschter Miete und Restnutzungsdauer.
 * Body: { object, varianten, wohnungen, aufteilung } - siehe PotenzialService.rechne.
 * Antwort traegt immer die Kennzeichnung „Potenzialwert …, keine Verkehrswertermittlung“. */
/* ══ v2542 · ABRUF „MARKTPREISE" (Pilot-Analyse) UND SEIN VERLAUF ════════════
   Marcel 20.10.2026: abrufbar aus dem Tab Pilot-Analyse, kostet Guthaben
   (1 × erweiterte Marktpreisindikation - abgerechnet im Haupt-Backend, das erst
   nach der Kontingentprüfung hierher ruft), geht mit in den Marktbericht, und
   mehrere Abrufe über die Zeit werden als Verlauf bewertet.
   Gespeichert wird, was der Abruf gemessen hat (mb.potenzial_abrufe), der
   Verlauf rechnet nichts nach, er vergleicht die gespeicherten Zahlen. */
function _abrufKurz(out) {
  const h = out.haus || {};
  const stufe = (s) => (h[s] ? { ertragswert: h[s].wert ?? null, mpi_angebote: h[s].mpi_angebote ?? null,
    mpi_spanne: h[s].mpi_angebote_spanne || null, rohertragsfaktor_x_miete: h[s].mpi_rohertrag ? h[s].mpi_rohertrag.wert : null,
    miete_jahr: h[s].miete_wohnen_jahr ?? null, rnd: h[s].rnd ?? null,
    /* v2842 · Abschlag und Wert ohne Abschlag je Stufe (Marcel: „Sind da Abschläge drin?") */
    mpi_abschlag_pct: h[s].mpi_abschlag_pct ?? null, mpi_angebote_roh: h[s].mpi_angebote_roh ?? null } : null);
  return { kennzeichnung: out.kennzeichnung || null, ags: out.ags || null,
    stufen: { bestand: stufe('bestand'), mieterhoehung: stufe('mieterhoehung'), zielbild: stufe('zielbild') },
    markt: out.markt || null, mpi: out.mpi || null, etw_markt: out.etw_markt || null,
    wohnungen: (out.wohnungen || []).map((w) => ({ nr: w.nr, art: w.art, wfl: w.wfl, mpi_etw: w.mpi_etw || null, als_etw: w.als_etw || null })),
    lzs_pct: out.basis ? out.basis.lzs_pct : null };
}
/** Einordnung des Verlaufs: je Kennzahl die Veränderung gegen den ersten und den vorigen Abruf. */
function _verlaufEinordnung(zeilen) {
  if (!zeilen || zeilen.length < 2) return { genug: false, text: zeilen && zeilen.length === 1
    ? 'Erst ein Abruf - ab dem zweiten zeigt der Verlauf, wie sich Preise und Mieten entwickeln.' : null, kennzahlen: [] };
  const alt = zeilen[zeilen.length - 1], neu = zeilen[0];   /* zeilen: neueste zuerst */
  const tage = Math.max(1, Math.round((new Date(neu.abgerufen_am) - new Date(alt.abgerufen_am)) / 864e5));
  const get = (z, pfad) => pfad.reduce((o, k) => (o == null ? null : o[k]), z.daten);
  const K = [
    ['Kaufpreis Haus (Median €/m²)', ['markt', 'kauf_haus', 'median_qm']],
    ['Kaufpreis Eigentumswohnung (Median €/m²)', ['markt', 'kauf_etw', 'median_qm']],
    ['Angebotsmiete (Median €/m²)', ['markt', 'miete', 'median_qm']],
    ['Marktpreisindikation Bestand', ['stufen', 'bestand', 'mpi_angebote']],
    ['Ertragswert Bestand', ['stufen', 'bestand', 'ertragswert']],
  ];
  const kennzahlen = K.map(([t, p]) => {
    const a = Number(get(alt, p)), b = Number(get(neu, p));
    if (!(a > 0) || !(b > 0)) return null;
    const pct = (b / a - 1) * 100;
    const jahr = tage >= 90 ? (Math.pow(b / a, 365 / tage) - 1) * 100 : null;
    return { kennzahl: t, von: a, bis: b, pct: Math.round(pct * 10) / 10, pct_jahr: jahr != null ? Math.round(jahr * 10) / 10 : null,
      richtung: Math.abs(pct) < 2 ? 'stabil' : (pct > 0 ? 'steigend' : 'fallend') };
  }).filter(Boolean);
  const dt = (d) => new Date(d).toLocaleDateString('de-DE');
  const teile = kennzahlen.filter((k) => /^Kaufpreis|^Angebotsmiete/.test(k.kennzahl))
    .map((k) => k.kennzahl.replace(/ \(Median €\/m²\)/, '') + ' ' + (k.pct > 0 ? '+' : '') + String(k.pct).replace('.', ',') + ' % (' + k.richtung + ')');
  return { genug: true, tage, seit: alt.abgerufen_am, abrufe: zeilen.length, kennzahlen,
    text: teile.length ? 'Seit dem ' + dt(alt.abgerufen_am) + ' (' + zeilen.length + ' Abrufe, ' + (tage === 1 ? 'einem Tag' : tage + ' Tagen') + '): ' + teile.join(', ') + '.'
      + (tage < 90 ? ' Der Zeitraum ist kurz; Angebotsdaten schwanken - erst über mehrere Monate ist eine Richtung belastbar.' : '') : null };
}
router.post('/potenzial/markt', async (req, res) => {
  const t0 = Date.now();
  try {
    const body = req.body || {};
    const uid = _uidAus(req);
    if (!uid) return res.status(400).json({ verfuegbar: false, grund: 'Ohne Nutzer kein Abruf.' });
    const obj = body.object || body.dealpilot || null;
    if (!obj || typeof obj !== 'object') return res.status(400).json({ verfuegbar: false, grund: 'Kein Objekt im Aufruf.' });
    const wb = await runLimited(() => ReportOrchestrator.generate(
      { dealpilot: obj, wert_stufe: 3, user_id: uid }, { nurWertBasis: true }));
    /* v2542a · je Wohnung beides nebeneinander (Marcel: „unter Ertragswert der Wohnung
       auch die Marktpreisindikation"): der Ertragswert als ETW entsteht im Aufteilungs-
       zweig - im Abruf rechnet er immer mit; ohne „aufgeteilt" fällt nur die
       Aufteilungsbilanz (Kosten, Potenzial) wieder weg. */
    const _aufIn = body.aufteilung || {};
    const out = await PotenzialService.rechne(wb, Object.assign({}, body, { markt: true,
      aufteilung: Object.assign({}, _aufIn, { aktiv: true, kosten_eur: _aufIn.kosten_eur != null ? _aufIn.kosten_eur : 0 }) }));
    if (!_aufIn.aktiv) delete out.aufteilung;
    /* Ohne Freigabe Stufe 3 (Haupt-Backend, ertragswertFreigabe) keine Ertragswerte -
       weder in der Antwort noch im gespeicherten Abruf (v2431-Regel). */
    if (body.ohne_ertragswert) {
      Object.values(out.haus || {}).forEach((h) => { if (h) { h.wert = null; h.ertragswert_gesperrt = true; } });
      (out.wohnungen || []).forEach((w) => { delete w.als_etw; delete w.anteil_am_haus; });
      delete out.aufteilung;
      out.ertragswert_gesperrt = true;
    }
    const kurz = _abrufKurz(out);
    /* v2556c · Ein leerer Abruf wird weder gespeichert noch abgerechnet (ohne
       abruf.id bucht das Haupt-Backend nichts). Bismarckstr. 21.10.2026: Abruf 8
       und 9 kamen ohne eine einzige Zahl zurueck, standen im Verlauf und kosteten
       je 1 × erweiterte Marktpreisindikation. */
    const _mk = kurz.markt || {}, _sb = (kurz.stufen && kurz.stufen.bestand) || {};
    const _hatZahl = [_mk.kauf_haus, _mk.kauf_etw, _mk.miete].some((m) => m && m.median_qm != null)
      || _sb.ertragswert != null || _sb.mpi_angebote != null;
    if (!_hatZahl) {
      console.log('[req] POST /potenzial/markt leer - nicht gespeichert, nicht berechnet');
      return res.json({ verfuegbar: false, leer: true, kennzeichnung: out.kennzeichnung || null,
        grund: (out.grund ? out.grund + ' ' : '') + 'Für dieses Objekt kamen keine Marktdaten zurück. Der Abruf wurde nicht gespeichert und nicht vom Kontingent abgezogen.' });
    }
    const ref = body.external_ref ? String(body.external_ref).slice(0, 80) : null;
    const adr = (wb.ref && wb.ref.address) ? String(wb.ref.address).slice(0, 200) : null;
    const ins = await q('INSERT INTO mb.potenzial_abrufe (user_id, external_ref, adresse, ags, objektart, daten) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, abgerufen_am',
      [uid, ref, adr, out.ags || null, (wb.ref && wb.ref.property_type) || null, JSON.stringify(kurz)]);
    const zeilen = await q('SELECT id, abgerufen_am, daten FROM mb.potenzial_abrufe WHERE user_id = $1 AND external_ref IS NOT DISTINCT FROM $2 ORDER BY abgerufen_am DESC LIMIT 24', [uid, ref]);
    out.abruf = { id: ins[0] && ins[0].id, abgerufen_am: ins[0] && ins[0].abgerufen_am };
    out.verlauf = { abrufe: zeilen.map((z) => ({ id: z.id, abgerufen_am: z.abgerufen_am, markt: z.daten.markt || null,
      bestand: z.daten.stufen && z.daten.stufen.bestand, etw_summe: z.daten.etw_markt ? z.daten.etw_markt.summe_bestand : null })),
      einordnung: _verlaufEinordnung(zeilen) };
    out.took_ms = Date.now() - t0;
    console.log('[req] POST /potenzial/markt ' + (out.verfuegbar ? 'ok' : 'nicht verfuegbar') + ' Abruf ' + (out.abruf.id || '-') + ' in ' + out.took_ms + 'ms');
    res.json(out);
  } catch (e) {
    console.error('[req] /potenzial/markt FEHLER:', e.message);
    res.status(500).json({ verfuegbar: false, grund: e.message });
  }
});
router.get('/potenzial/markt/verlauf', async (req, res) => {
  try {
    const uid = _uidAus(req);
    if (!uid) return res.status(400).json({ abrufe: [], grund: 'Ohne Nutzer kein Verlauf.' });
    const ref = req.query.external_ref ? String(req.query.external_ref).slice(0, 80) : null;
    const zeilen = await q('SELECT id, abgerufen_am, adresse, daten FROM mb.potenzial_abrufe WHERE user_id = $1 AND external_ref IS NOT DISTINCT FROM $2 ORDER BY abgerufen_am DESC LIMIT 24', [uid, ref]);
    res.json({ abrufe: zeilen.map((z) => ({ id: z.id, abgerufen_am: z.abgerufen_am, adresse: z.adresse, daten: z.daten })),
      einordnung: _verlaufEinordnung(zeilen) });
  } catch (e) { res.status(500).json({ abrufe: [], grund: e.message }); }
});

/* ══ stufe3-vorschau-1 · POST /reports/stufe3-vorschau ══════════════════════════════════════
   Marcel 08.12.2026: „prüfen während der Eingabe, welches Level A–D wir mit Stufe-3-Marktbericht
   erreichen können. So sieht der Kunde gleich, ob es sich für ihn lohnt."
   Body: { object } wie /potenzial. NUR LESEN: ReportOrchestrator mit nurWertBasis (derselbe Weg wie der
   Bericht bis zum Quercheck, kein Eintrag in mb.properties/mb.market_reports, keine KI, kein Kontingent),
   Kauf- und Mietangebote nur aus dem Zwischenspeicher (ohneMarktdaten). Die Stufen liest
   lib/stufe3_vorschau.js aus dem Ergebnis, dieselbe Funktion liest sie aus dem gespeicherten Bericht.
   Antwort OHNE Werte (kein Zins, kein Faktor, kein Bodenrichtwert): nur Stufen und Erklaerung.
   Zwischenspeicher 30 Minuten je Objektsignatur, gleichzeitige Anfragen derselben Signatur teilen
   sich einen Lauf. */
const S3V_TTL_MS = 30 * 60 * 1000;
const _s3vLauf = new Map();
router.post('/reports/stufe3-vorschau', async (req, res) => {
  const t0 = Date.now();
  try {
    const body = req.body || {};
    const obj = body.object || body.dealpilot || null;
    if (!obj || typeof obj !== 'object') return res.status(400).json({ verfuegbar: false, grund: 'Kein Objekt im Aufruf.' });
    const m = DealPilotObjectMapper.reportInput(obj);
    const d = (obj && obj.data) || obj;
    if (!String(d.plz || '').trim() || !(m.address || d.str)) {
      return res.json({ verfuegbar: false, unvollstaendig: true, grund: 'Für die Vorschau fehlen noch Anschrift und Postleitzahl.' });
    }
    if (!m.property_type) return res.json({ verfuegbar: false, unvollstaendig: true, grund: 'Für die Vorschau fehlt noch die Objektart.' });
    const sig = 's3v|' + crypto.createHash('sha1').update(JSON.stringify(m)).digest('hex');
    const hit = cacheGet(sig);
    if (hit) return res.json(Object.assign({}, hit, { zwischenspeicher: true, took_ms: Date.now() - t0 }));
    let lauf = _s3vLauf.get(sig);
    if (!lauf) {
      lauf = (async () => {
        const wb = await runLimited(() => ReportOrchestrator.generate(
          { dealpilot: obj, wert_stufe: 3, user_id: _uidAus(req) || null }, { nurWertBasis: true, ohneMarktdaten: true, leise: true }));
        const s = stufenAusBericht({ cross_check: wb.cross_check, land_value: wb.land_value_roh || wb.land_value,
          herkunft: herkunftAusWertParams(wb.wert_params) }, { vorschau: true });
        s.stand = new Date().toISOString().slice(0, 10);
        s.hinweis = 'Vorschau aus deinen bisherigen Angaben. Der Bericht kann abweichen, wenn sich Angaben ändern oder Marktdaten fehlen.';
        cacheSet(sig, s, S3V_TTL_MS);
        return s;
      })().finally(() => _s3vLauf.delete(sig));
      _s3vLauf.set(sig, lauf);
    }
    const out = await lauf;
    console.log('[req] POST /reports/stufe3-vorschau ' + (out.gesamt || '-') + ' in ' + (Date.now() - t0) + 'ms');
    res.json(Object.assign({}, out, { took_ms: Date.now() - t0 }));
  } catch (e) {
    console.error('[req] /reports/stufe3-vorschau FEHLER:', e.message);
    res.status(500).json({ verfuegbar: false, grund: 'Die Vorschau ist gerade nicht verfügbar.' });
  }
});

router.post('/potenzial', async (req, res) => {
  const t0 = Date.now();
  try {
    const body = req.body || {};
    const obj = body.object || body.dealpilot || null;
    if (!obj || typeof obj !== 'object') return res.status(400).json({ verfuegbar: false, grund: 'Kein Objekt im Aufruf.' });
    const wb = await runLimited(() => ReportOrchestrator.generate(
      { dealpilot: obj, wert_stufe: 3, user_id: _uidAus(req) || null }, { nurWertBasis: true }));
    /* v3265 · aufgeteilt: das Angebotsniveau für Wohnungen aus dem jüngsten Abruf „Marktpreise"
       DIESES Nutzers für DIESES Objekt (serverseitig gelesen, nicht vom Aufrufer übernommen).
       markt bleibt hier immer false - der abgerechnete Abruf läuft nur über /potenzial/markt
       (bis v3264 konnte ein Aufrufer markt: true mitschicken und den Abruf ohne Buchung auslösen). */
    let _etwAbruf = null;
    try {
      const _uid = _uidAus(req), _ext = body.external_ref ? String(body.external_ref).slice(0, 80) : null;
      if (_uid && _ext && body.aufteilung && body.aufteilung.aktiv) {
        const z = await q('SELECT abgerufen_am, daten FROM mb.potenzial_abrufe WHERE user_id = $1 AND external_ref = $2 ORDER BY abgerufen_am DESC LIMIT 1', [_uid, _ext]);
        if (z && z[0] && z[0].daten && Array.isArray(z[0].daten.wohnungen)) _etwAbruf = { abgerufen_am: z[0].abgerufen_am, wohnungen: z[0].daten.wohnungen };
      }
    } catch (e) { _etwAbruf = null; }
    const out = await PotenzialService.rechne(wb, Object.assign({}, body, { markt: false, _etw_abruf: _etwAbruf }));
    out.took_ms = Date.now() - t0;
    console.log('[req] POST /potenzial ' + (out.verfuegbar ? 'EW ' + (out.haus && out.haus.bestand && out.haus.bestand.wert) : 'nicht verfuegbar') + ' in ' + out.took_ms + 'ms');
    res.json(out);
  } catch (e) {
    console.error('[req] /potenzial FEHLER:', e.message);
    res.status(e.status && e.status < 500 ? 200 : 500).json({ verfuegbar: false, grund: e.message, kennzeichnung: PotenzialService.KENNZEICHNUNG });
  }
});
