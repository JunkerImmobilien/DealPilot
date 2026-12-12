'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/einrichtung.js — v6370 · Start, Einrichtung, Neues Objekt, Quick-Check und Haus-Check geführt im Connector
 *
 * Marcel 06.12.2026: „Kann man die Einrichtung und alles auch über den MCP abbilden? Auch das Anlegen der Objekte, also unter
 * Neues Objekt oder Quick-Check? Und das visualisiert in Claude und ChatGPT, also geführt und auch grafisch optisch dargestellt?“
 *
 * GEMESSEN, dann gebaut (Bericht Dateien/MCP/BERICHT-v6370-einrichtung.md):
 *   · Einrichtungsfenster der App (js/onboarding.js SCHRITTE): Aussehen, Deine Daten, Anlegerprofil (Finanzierung), Steuer,
 *     Bewertung, Detailgrad, Hilfe. Gespeichert wird dort in DREI vorhandene Speicher. Am Konto (Server) liegen davon nur
 *     Investmentprofil, Anlegerprofil-Set und Bewertungsprofil (user_settings browser_vorgaben, vorgaben-sync.js). Aussehen
 *     (dp_layout), Detailgrad (dp_detailgrad_zuletzt) und Rundgang liegen NUR im Browser, die Stammdaten in user_settings
 *     stammdaten (Name, Anschrift für PDFs). Der Connector setzt deshalb nur, was am Konto liegt, und verlinkt den Rest in die App.
 *     Eine Linie oder Nutzung fragt das Einrichtungsfenster NICHT, die Nutzung (Vermieten, Selbst nutzen) fragt die App je Objekt.
 *   · Start „Womit willst du starten?“ (js/startbereich.js): Neues Objekt, Quick Boarding, Unterlagen hineinziehen. Das Fenster
 *     „Was hast du vor?“ fragt Nutzung (Vermieten, Selbst nutzen) und Ziel (Quick-Check, komplettes Objekt). Selbst nutzen nur mit
 *     der Vorschau-Funktion eigennutzer.
 *
 * NICHTS NEU GERECHNET, NICHTS ZWEIMAL GEFÜHRT:
 *   Anlegerprofile        generated/frontend-konstanten.json anlegerprofile (DpStandardKarten.SETS, tools/frontend-konstanten.mjs)
 *   Risikotext je Profil  frontend-konstanten.json profil_grenzen (onboarding.js GRENZEN)
 *   Bewertungsprofile     rechenkerne.ds2Presets() (DealScore2.getPresets, gespiegelt)
 *   Vorgaben              frontend-konstanten.json investment_vorgaben (config.js)
 *   Quick-Check           services/mcp/quickcheck.js quickcheck_auswertung (js/qc-auswertung.js, gespiegelt), Pflicht aus pflichtPruefen
 *   Haus-Check            rechenkerne.eigennutzerKern().rechneDemo (js/eigennutzer-kern.js, gespiegelt) mit denselben Daten wie die App:
 *                         routes/marketStats.js schnellcheckDaten (Vergleichsmiete, Lage, Nebenkosten), Marktzins wie quickcheck.zinsAusMarkt
 *   Objekt anlegen        objekt_gefuehrt (v6240, services/mcp/gefuehrt.js) mit nutzung, quickcheck_uebernehmen
 *   Schreiben             einrichtung_speichern (stufe schreiben): Tor mit Einmal-Token (bestaetigung.js, VORSCHAU 'fn'), danach derselbe
 *                         Blob wie flowProfil.blobNeu bzw. steuerung.schluesselSetzen (Marke flow_angelegt, mcp_gesetzt)
 *
 * Eine Ansicht ui://dealpilot/start-v6370.html (ui/start.html) für alle Arten, jede Art auch als Text (Markdown).
 * Zugangsdaten werden nie über den Connector erfragt (Verbindungen nur als Stand und Link). Kundentexte ohne Gedankenstrich und Semikolon.
 *
 * v6550 · Marcel 07.12.2026 abends: „die einrichtung soll über den mcp gehen … investoren set, die einstellungen, die man braucht,
 * und auch welche stufe man abruft. Ob man Einsteiger, fortgeschritten oder Experte ist. Das muss alles funktionieren.“
 *   · DETAILGRAD AM KONTO: dp_detailgrad_zuletzt steht jetzt in browser_vorgaben (frontend/js/vorgaben-sync.js KEYS, Nachzug des
 *     Browserwerts, wenn das Konto noch keinen hat). Der Connector zeigt und setzt ihn (Antwort detailgrad 1, 2, 3 bzw. Einsteiger,
 *     Fortgeschritten, Experte), über das Tor wie alles andere. Ein Kunde mit Platz beim Partner bekommt höchstens die Stufe, die der
 *     Partner gewählt hat (partnerKunden.aktiveVerbindung, wie partner-kunden.js rechteAnwenden). Die Marktbericht-Stufe ist keine
 *     Kontovorgabe: sie wird je Abruf gewählt und ist bis zum Detailgrad frei (objekt-reiter.js mbWahl), der Detailgrad deckelt sie.
 *   · STAMMDATEN: Name, Firma, Rolle, Anschrift, Telefon, E-Mail und Webseite für die PDFs (user_settings stammdaten, dieselben
 *     Felder wie js/settings.js, js/konto-stammdaten.js gleicht ab). Logo, Steuernummer und USt-ID bleiben in der App. Legt der
 *     Connector den Blob neu an, trägt er die Marke mcp_angelegt: die App führt dann ihre lokalen Felder dazu, statt sie zu ersetzen.
 *   · ABSCHLUSS: sind alle Schritte beantwortet, setzt das Speichern auch den Merker „Ersteinrichtung erledigt“ (stammdaten
 *     onboarding_fertig), damit das Einrichtungsfenster der App nicht noch einmal alles fragt.
 *   · Jeder Schritt des Einrichtungsfensters (onboarding.js SCHRITTE) hat hier eine Entsprechung: Aussehen und Hilfe (Rundgang)
 *     bleiben bewusst am Gerät bzw. in der App und kommen als Link. Das Aussehen passt je Bildschirm (Handy oder großer Monitor).
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const VERSION = 'v6550';
/* v7600 · neue Art 'fragen' (fragen_auswahl, services/mcp/fragenAuswahl.js) in derselben Ansicht: neue Adresse, damit kein Host die alte
   Ansicht aus dem Zwischenspeicher zeigt */
const UI_URI = 'ui://dealpilot/start-v7600.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'start.html');
const ARTEN = { start: true, einrichtung: true, neu: true, qc_gefuehrt: true, hauscheck: true, fragen: true };
const WERKZEUGE_MIT_ANSICHT = ['dealpilot_start', 'einrichtung_gefuehrt', 'einrichtung_speichern', 'objekt_neu', 'quickcheck_gefuehrt', 'haus_check', 'fragen_auswahl'];
const FA = require('./fragenAuswahl');   /* v7600 · Fragen zur Auswahl, Ansicht hier (ui/start.html Art 'fragen') */
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-start', title: 'DealPilot Start und Einrichtung', mimeType: UI_MIME,
  description: 'Start mit drei Wegen, Fragen zur Auswahl, geführte Einrichtung, Neues Objekt (Vermieten oder Selbst nutzen), Quick-Check und Haus-Check geführt mit Ergebnis (MCP App).' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

/* ── Zugänge nach außen, im Prüfer ersetzbar ── */
const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  marke: (uid) => require('../resellerBrandLookup').brandForUser(uid),
  integrationen: (ctx) => require('./integrationen').integrationen_status(ctx),
  eigFrei: (uid) => { const vorschau = require('../vorschau'); return vorschau.darf({ id: uid }, 'eigennutzer'); },
  schnell: (q) => require('../../routes/marketStats').schnellcheckDaten(q),
  bauzins: () => require('../bauzinsService').getBauzins(),
  werkzeuge: () => require('../mcpWerkzeuge'),
  qc: () => require('./quickcheck'),
  jetzt: () => Date.now(),
  /* v6550 · höchste Stufe, die der Partner einem Kunden mit Platz freigibt (sonst null), wie partnerKunden.meinStand verbunden.stufe */
  partnerStufe: async (uid) => {
    const v = await require('../partnerKunden').aktiveVerbindung(uid);
    return v && v.platz_art === 'platz' && v.stufe ? Number(v.stufe) : null;
  }
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}
let _konst = null;
function konst() { return _konst || (_konst = (require('../../generated/frontend-konstanten.json').daten || {})); }
const rk = () => require('../rechenkerne');

/* ── Hilfen ── */
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w || null; }
function zahl(v) {
  if (v == null || v === '' || typeof v === 'boolean') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/\s|€|%|m²|Euro|Prozent/gi, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const de = (x, st) => (x == null || !Number.isFinite(Number(x)) ? '' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: st || 0, maximumFractionDigits: st == null ? 2 : st }));
const eur = (x) => (x == null || !Number.isFinite(Number(x)) ? 'nicht gerechnet' : Math.round(Number(x)).toLocaleString('de-DE') + ' €');
const zelle = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' ');
function tab(kopf, zeilen) { return '| ' + kopf.map(zelle).join(' | ') + ' |\n|' + kopf.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n'); }
function appLink(ctx, w) { try { return require('./integrationen').appLink(ctx, w); } catch (e) { return null; } }
async function _marke(uid) {
  try { const b = await deps().marke(uid); return b && b.name ? { name: String(b.name).slice(0, 60), akzent: /^#[0-9a-fA-F]{6}$/.test(b.accent || '') ? b.accent : null } : null; } catch (e) { return null; }
}
async function _vorgaben(uid) {
  const r = await deps().query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'browser_vorgaben'", [uid]);
  const v = r && r.rowCount ? _json(r.rows[0].wert) : null;
  return v && typeof v === 'object' ? v : null;
}
/* v6550 · Stammdaten (Name, Anschrift für PDFs, Merker „Ersteinrichtung erledigt“), wie js/konto-stammdaten.js */
async function _stammdaten(uid) {
  const r = await deps().query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'stammdaten'", [uid]);
  const v = r && r.rowCount ? _json(r.rows[0].wert) : null;
  return v && typeof v === 'object' ? v : null;
}
async function _partnerStufe(uid) { try { const s = await deps().partnerStufe(uid); return s >= 1 && s <= 3 ? s : null; } catch (e) { return null; } }
async function _eigFrei(uid) { try { return (await deps().eigFrei(uid)) === true; } catch (e) { return false; } }
/** Rückfrage eines schreibenden Werkzeugs über das Tor (nichts geschrieben), wie gefuehrt.js rueck() */
async function _rueck(ctx, name, args) {
  const W = deps().werkzeuge();
  const z = { user_id: ctx.userId, zugang_id: ctx.zugangId || null, kanal: ctx.kanal || 'mcp', zustand: {} };
  const r = await W.aufrufen(z, name, args, ctx.basis);
  const x = (r && r.ergebnis) || {};
  return x.bestaetigung_noetig ? { werkzeug: name, bestaetigung_noetig: true, frage: x.frage, naechster_aufruf: x.naechster_aufruf, gueltig_bis: x.gueltig_bis }
    : { werkzeug: name, moeglich: false, hinweis: x.hinweis || 'So nicht speicherbar.' };
}

/* ═══ Einrichtung ═══════════════════════════════════════════════════════ */
/* Schritte in der Reihenfolge des Einrichtungsfensters (onboarding.js SCHRITTE). app: liegt nur im Browser bzw. in der App. */
const SCHRITTE = [
  { id: 'aussehen', titel: 'Wie soll DealPilot aussehen?', kurz: 'Aussehen', app: true,
    satz: 'Das Aussehen (Aktenmappe, Kanzlei oder Tower) gehört zum Gerät, auf dem Handy passt ein anderes als am großen Bildschirm. Du wählst es in der App.', tab: 'darstellung' },
  { id: 'daten', titel: 'Deine Daten', kurz: 'Daten',
    satz: 'Name, Firma und Anschrift stehen auf deinen PDFs. Die PLZ deines Wohnorts bestimmt die Grunderwerbsteuer-Vorbelegung. Logo, Steuernummer und USt-ID trägst du in der App ein.', tab: 'profil' },
  { id: 'anlegerprofil', titel: 'Dein Anlegerprofil, womit sollen wir rechnen?', kurz: 'Finanzierung',
    satz: 'Mit diesen Werten rechnet jeder neue Quick-Check, bis du am Objekt etwas anderes einträgst. Alles bleibt in den Einstellungen änderbar.' },
  { id: 'steuer', titel: 'Steuer', kurz: 'Steuer',
    satz: 'Der Grenzsteuersatz ist der Satz auf den nächsten Euro Einkommen. Aus dem zu versteuernden Einkommen schätzt ihn die App, Einkommensdaten bleiben in der App.', tab: 'steuer' },
  { id: 'bewertung', titel: 'Wie soll DealPilot bewerten?', kurz: 'Bewertung',
    satz: 'Das Profil gewichtet Rendite, Finanzierung, Risiko, Lage und Upside im Deal Score und lässt sich jederzeit ändern.' },
  { id: 'detailgrad', titel: 'Wie tief möchtest du einsteigen?', kurz: 'Detailgrad',
    satz: 'Wie viele Felder du bei einem Objekt siehst, gilt am Konto für alle Objekte und auf jedem Gerät. Bis zu dieser Stufe rufst du auch den Marktbericht ab. Ausgeblendete Felder behalten ihre Werte und rechnen weiter.', tab: 'standardwerte' },
  { id: 'hilfe', titel: 'Möchtest du Hilfe beim Start?', kurz: 'Hilfe', app: true,
    satz: 'Den Rundgang durch die App und den Piloten (F1 oder ?) startest du in der App. Der Rundgang läuft im Browser.', zu: 'hilfe' },
  { id: 'verbindungen', titel: 'Verbindungen', kurz: 'Verbindungen', hinweis: true,
    satz: 'ViVi, ImmoMetrica, Makler-Hub und Telegram verbindest du in der App. Zugangsdaten gibst du nur dort ein, nie im Chat.' }
];
/* v6550 · Detailgrad: Texte aus dem Einrichtungsfenster (onboarding.js DETAILGRAD über frontend-konstanten.json), Namen wie detailgrad.js NAMEN */
const DG_NAME = { 1: 'Einsteiger', 2: 'Fortgeschritten', 3: 'Experte' };
const DG_SCHLUESSEL = 'dp_detailgrad_zuletzt';
function detailgradStufen() {
  const d = konst().detailgrad;
  return Array.isArray(d) && d.length === 3 ? d.slice() : [1, 2, 3].map((n) => ({ n: n, name: DG_NAME[n], unter: '', fuer: '' }));
}
function dgName(v) { const n = parseInt(v, 10); return DG_NAME[n] || null; }
/* v6550 · Stammdaten: Antwort → Feld in dp_user_settings (js/settings.js), Grenzen wie dort sinnvoll */
const SD_FELDER = {
  name: { k: 'user_name', wort: 'Name', max: 80 },
  firma: { k: 'user_company', wort: 'Firma', max: 100 },
  rolle: { k: 'user_role', wort: 'Rolle', max: 60 },
  anschrift_strasse: { k: 'pdf_address', wort: 'Straße und Hausnummer', max: 100 },
  anschrift_plz: { k: 'pdf_plz', wort: 'PLZ der Anschrift', re: /^\d{5}$/, grund: 'fünfstellige Postleitzahl' },
  anschrift_ort: { k: 'pdf_city', wort: 'Ort der Anschrift', max: 60 },
  telefon: { k: 'pdf_phone', wort: 'Telefon', re: /^[+\d][\d\s()/.-]{3,30}$/, grund: 'eine Telefonnummer aus Ziffern' },
  email: { k: 'pdf_email', wort: 'E-Mail für PDFs', re: /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/, grund: 'eine E-Mail-Adresse' },
  webseite: { k: 'pdf_website', wort: 'Webseite', max: 100 }
};
const ZINSSTUFE = { premium: 'Premium (LTV 60 %)', standard: 'Standard (LTV 80 %)', schwach: 'Schwach (LTV 90 %)', voll: 'Vollfinanzierung (LTV 100 %)' };
/* Eingaben „Selbst festlegen“ und Steuer: Schlüssel im Investmentprofil (investment-profile.js), Grenzen wie die Felder der App */
const FELDER = {
  zinsbindung_default: { schritt: 'anlegerprofil', wort: 'Zinsbindung', einheit: 'Jahre', werte: [5, 10, 15, 20] },
  zins_margin: { schritt: 'anlegerprofil', wort: 'Zinsstufe', werte: Object.keys(ZINSSTUFE), texte: ZINSSTUFE },
  zins_override: { schritt: 'anlegerprofil', wort: 'Eigener Zinssatz', einheit: '% p. a.', min: 0.1, max: 15 },
  tilgung_default: { schritt: 'anlegerprofil', wort: 'Anfangstilgung', einheit: '%', min: 0, max: 10 },
  ek_quote_default: { schritt: 'anlegerprofil', wort: 'Eigenkapital', einheit: '% vom Kaufpreis', min: 0, max: 100 },
  max_ltv: { schritt: 'anlegerprofil', wort: 'Beleihungsauslauf (LTV)', einheit: '% vom Kaufpreis', min: 1, max: 150 },
  mietausfall_pct: { schritt: 'anlegerprofil', wort: 'Kalkulatorischer Mietausfall', einheit: '% der Nettokaltmiete', min: 0, max: 20 },
  min_dscr: { schritt: 'anlegerprofil', wort: 'Mindest-DSCR', einheit: '', min: 0.5, max: 3 },
  grenzsteuersatz: { schritt: 'steuer', wort: 'Grenzsteuersatz', einheit: '%', min: 0, max: 55 },
  kirchensteuer: { schritt: 'steuer', wort: 'Kirchensteuer', werte: [0, 8, 9], texte: { 0: 'keine', 8: '8 % (BY, BW)', 9: '9 % (übrige)' } }
};
const SET_FELD = { ip_tilgung_default: 'tilgung_default', ip_ek_quote_default: 'ek_quote_default', ip_mietausfall_pct: 'mietausfall_pct', ip_min_dscr: 'min_dscr', ip_angebot_abschlag_pct: 'angebot_abschlag_pct' };
const IP_WORT = { tilgung_default: 'Anfangstilgung', ek_quote_default: 'Eigenkapital', mietausfall_pct: 'Mietausfall', min_dscr: 'Mindest-DSCR',
  angebot_abschlag_pct: 'Angebotsabschlag', zinsbindung_default: 'Zinsbindung', zins_margin: 'Zinsstufe', zins_override: 'Zinssatz', max_ltv: 'Beleihungsauslauf (LTV)',
  grenzsteuersatz: 'Grenzsteuersatz', kirchensteuer: 'Kirchensteuer', splitting: 'Veranlagung', bundesland: 'Bundesland', ai_risk: 'Risikoprofil' };
const IP_EINHEIT = { tilgung_default: ' %', ek_quote_default: ' %', mietausfall_pct: ' %', angebot_abschlag_pct: ' %', zinsbindung_default: ' Jahre', zins_override: ' %', max_ltv: ' %', grenzsteuersatz: ' %', kirchensteuer: ' %' };

function anlegerprofile() { return (konst().anlegerprofile || []).slice(); }
function bewertungsprofile() { try { return rk().ds2Presets().map((p) => Object.assign({}, p, { description: String(p.description || '').replace(/\s*[—–]\s*/g, ', ') })); } catch (e) { return [{ key: 'balanced', label: 'Ausgewogen', description: '' }]; } }
function grenzen() { return konst().profil_grenzen || {}; }

/** Anzeige eines Investmentprofil-Werts */
function zeigWert(k, v, vorgabe) {
  if (v === undefined || v === null || v === '') {
    if (k === 'zins_override') return 'indikativer Marktzins';
    if (k === 'angebot_abschlag_pct') return 'Marktdurchschnitt';
    if (vorgabe != null && vorgabe !== '') return zeigWert(k, vorgabe) + ' (Vorgabe)';
    return 'nicht gesetzt';
  }
  if (k === 'splitting') return v === true || v === 'true' ? 'Zusammenveranlagung (Splitting)' : 'Einzelveranlagung';
  if (k === 'zins_margin') return ZINSSTUFE[v] || String(v);
  if (k === 'kirchensteuer') return Number(v) ? de(v) + ' %' : 'keine';
  if (typeof v === 'number' || zahl(v) != null && /^[\d.,\s-]+$/.test(String(v))) return de(zahl(v)) + (IP_EINHEIT[k] || '');
  return String(v);
}

/** Antworten prüfen → { gueltig, abgewiesen } */
function pruefeAntworten(ant, opt) {
  opt = opt || {};
  const gueltig = {}, abgewiesen = [];
  const a = ant && typeof ant === 'object' && !Array.isArray(ant) ? ant : {};
  const weg = (feld, gesagt, grund, erlaubt) => abgewiesen.push({ feld: feld, gesagt: gesagt, grund: grund, erlaubte_werte: erlaubt });
  Object.keys(a).slice(0, 40).forEach((k) => {
    const w = a[k];
    if (w == null || w === '') return;
    /* v6550 · Detailgrad 1 bis 3 oder Klartext, höchstens die Stufe des Partners */
    if (k === 'detailgrad') {
      const t = String(w).trim().toLowerCase();
      let n = /^[123]$/.test(t) ? Number(t) : null;
      if (n == null) { const f = Object.keys(DG_NAME).find((x) => DG_NAME[x].toLowerCase() === t || (t.length >= 4 && DG_NAME[x].toLowerCase().indexOf(t) === 0)); n = f ? Number(f) : null; }
      if (n == null) weg(k, w, 'Einsteiger, Fortgeschritten oder Experte', ['einsteiger', 'fortgeschritten', 'experte']);
      else if (opt.maxStufe && n > opt.maxStufe) weg(k, w, 'Dein Partner hat höchstens die Stufe ' + DG_NAME[opt.maxStufe] + ' freigegeben', Object.keys(DG_NAME).filter((x) => Number(x) <= opt.maxStufe).map((x) => DG_NAME[x].toLowerCase()));
      else gueltig.detailgrad = n;
      return;
    }
    /* v6550 · Stammdaten für die PDFs: Text ohne spitze Klammern und Steuerzeichen, Grenzen je Feld */
    if (SD_FELDER[k]) {
      const f = SD_FELDER[k];
      const s = String(w).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!s || /[<>]/.test(s) || s.length > (f.max || 100) || (f.re && !f.re.test(s))) weg(k, typeof w === 'string' ? w.slice(0, 120) : w, f.grund || ('Text bis ' + (f.max || 100) + ' Zeichen, ohne spitze Klammern'));
      else gueltig[k] = s;
      return;
    }
    if (k === 'abschliessen') { if (w === true || w === 'true') gueltig.abschliessen = true; return; }
    if (k === 'anlegerprofil') {
      const ids = anlegerprofile().map((x) => x.id).concat(['eigen']);
      const t = String(w).trim().toLowerCase();
      const treffer = anlegerprofile().find((x) => x.id === t || x.name.toLowerCase() === t || x.ds === t);
      if (treffer) gueltig.anlegerprofil = treffer.id;
      else if (/^(eigen|selbst|selbst festlegen)$/.test(t)) gueltig.anlegerprofil = 'eigen';
      else weg(k, w, 'unbekanntes Anlegerprofil', ids);
      return;
    }
    if (k === 'bewertungsprofil') {
      const t = String(w).trim().toLowerCase();
      const p = bewertungsprofile().find((x) => x.key === t || x.label.toLowerCase() === t);
      if (p) gueltig.bewertungsprofil = p.key; else weg(k, w, 'unbekanntes Bewertungsprofil', bewertungsprofile().map((x) => x.key));
      return;
    }
    if (k === 'plz_wohnort') {
      const p = String(w).replace(/\D/g, '');
      if (/^\d{5}$/.test(p)) gueltig.plz_wohnort = p; else weg(k, w, 'fünfstellige Postleitzahl');
      return;
    }
    if (k === 'zins_modus') { const t = String(w).toLowerCase(); if (t === 'markt' || t === 'eigen') gueltig.zins_modus = t; else weg(k, w, 'markt oder eigen', ['markt', 'eigen']); return; }
    if (k === 'veranlagung') {
      const t = String(w).toLowerCase();
      if (/^(einzel|einzelveranlagung|grundtabelle)$/.test(t)) gueltig.veranlagung = 'einzel';
      else if (/^(splitting|zusammen|zusammenveranlagung|splittingtabelle)$/.test(t)) gueltig.veranlagung = 'splitting';
      else weg(k, w, 'einzel oder splitting', ['einzel', 'splitting']);
      return;
    }
    const f = FELDER[k];
    if (!f) { weg(k, w, 'unbekanntes Feld der Einrichtung'); return; }
    if (f.werte) {
      const n = typeof f.werte[0] === 'number' ? zahl(w) : String(w).trim().toLowerCase();
      const o = f.werte.find((x) => x === n || (f.texte && String(f.texte[x]).toLowerCase() === String(w).trim().toLowerCase()));
      if (o === undefined) weg(k, w, 'passt zu keinem erlaubten Wert', f.werte.map((x) => (f.texte ? f.texte[x] : x)));
      else gueltig[k] = o;
      return;
    }
    const n = zahl(w);
    if (n == null || n < f.min || n > f.max) weg(k, w, 'eine Zahl von ' + de(f.min) + ' bis ' + de(f.max) + (f.einheit ? ' ' + f.einheit : ''));
    else gueltig[k] = n;
  });
  if (gueltig.zins_override != null && !gueltig.zins_modus) gueltig.zins_modus = 'eigen';
  if (gueltig.zins_modus === 'eigen' && gueltig.zins_override == null) {
    delete gueltig.zins_modus; weg('zins_override', '', 'Für den eigenen Zinssatz fehlt der Satz (zins_override)');
  }
  return { gueltig: gueltig, abgewiesen: abgewiesen };
}

/** Was gespeichert würde: Investmentprofil setzen/löschen, Schlüssel am Konto setzen/löschen, Zeilen alt → neu. Rein. */
function plan(g, keys, ip, sd) {
  keys = keys || {}; ip = ip || {};
  const sdSet = (sd && sd.settings && typeof sd.settings === 'object') ? sd.settings : {};
  const vor = konst().investment_vorgaben || {};
  const ipSetzen = {}, ipLoeschen = [], keysSetzen = {}, keysLoeschen = [], zeilen = [], sdSetzen = {};
  let fertigSetzen = false;
  /* v6550 · Stammdaten (Schritt Daten) */
  Object.keys(SD_FELDER).forEach((a) => {
    if (g[a] == null) return;
    const f = SD_FELDER[a], alt = sdSet[f.k] == null ? '' : String(sdSet[f.k]);
    if (alt === g[a]) return;
    sdSetzen[f.k] = g[a];
    zeilen.push({ schritt: 'daten', feld: a, wort: f.wort, alt: alt || 'leer', neu: g[a] });
  });
  const zeile = (schritt, k, alt, neu, wort) => { if (String(alt) !== String(neu)) zeilen.push({ schritt: schritt, feld: k, wort: wort || IP_WORT[k] || k, alt: alt, neu: neu }); };
  const ipNeu = (schritt, k, v) => {
    const altZ = zeigWert(k, ip[k], vor[k]);
    if (v === null) { if (ip[k] != null && ip[k] !== '') { ipLoeschen.push(k); zeile(schritt, k, altZ, zeigWert(k, null, vor[k])); } return; }
    if (String(ip[k]) === String(v)) return;
    ipSetzen[k] = v; zeile(schritt, k, altZ, zeigWert(k, v));
  };
  if (g.plz_wohnort) {
    let bl = null;
    try { const x = require('../botVorgabenService').grestFuerPlz(g.plz_wohnort); bl = x ? x.bundesland : null; } catch (e) { bl = null; }
    if (bl) ipNeu('daten', 'bundesland', bl);
  }
  let preset = g.bewertungsprofil || null;
  const set = g.anlegerprofil && g.anlegerprofil !== 'eigen' ? anlegerprofile().find((x) => x.id === g.anlegerprofil) : null;
  if (set) {
    Object.keys(set.werte || {}).forEach((wk) => {
      const k = SET_FELD[wk]; if (!k) return;
      const roh = String(set.werte[wk] == null ? '' : set.werte[wk]).trim();
      ipNeu('anlegerprofil', k, roh === '' ? null : Number(roh));
    });
    if (keys.dp_std_set !== set.id) { keysSetzen.dp_std_set = set.id; zeilen.push({ schritt: 'anlegerprofil', feld: 'dp_std_set', wort: 'Anlegerprofil', alt: _setName(keys.dp_std_set), neu: set.name }); }
    if (!preset) preset = set.ds;
  }
  ['zinsbindung_default', 'zins_margin', 'tilgung_default', 'ek_quote_default', 'max_ltv', 'mietausfall_pct', 'min_dscr'].forEach((k) => { if (g[k] != null) ipNeu('anlegerprofil', k, g[k]); });
  if (g.zins_modus === 'markt') ipNeu('anlegerprofil', 'zins_override', null);
  if (g.zins_modus === 'eigen' && g.zins_override != null) ipNeu('anlegerprofil', 'zins_override', g.zins_override);
  if (g.veranlagung) ipNeu('steuer', 'splitting', g.veranlagung === 'splitting');
  if (g.kirchensteuer != null) ipNeu('steuer', 'kirchensteuer', g.kirchensteuer);
  if (g.grenzsteuersatz != null) ipNeu('steuer', 'grenzsteuersatz', g.grenzsteuersatz);
  if (preset) {
    const altP = keys.dp_dealscore2_preset || 'balanced';
    const eigenGewichte = keys.dp_dealscore_eigen === '1' || keys.dp_dealscore2_preset === 'custom';
    if (altP !== preset || eigenGewichte || keys.dp_dealscore2_config != null) {
      keysSetzen.dp_dealscore2_preset = preset;
      /* wie DealScore2.setActivePreset: eine gewählte Vorlage löscht eigene Gewichte */
      if (keys.dp_dealscore2_config != null) keysLoeschen.push('dp_dealscore2_config');
      if (keys.dp_dealscore_eigen != null) keysLoeschen.push('dp_dealscore_eigen');
      zeilen.push({ schritt: 'bewertung', feld: 'dp_dealscore2_preset', wort: 'Bewertungsprofil', alt: eigenGewichte ? 'Eigene Gewichte' : _presetName(altP), neu: _presetName(preset) });
    }
    const gr = grenzen()[preset];
    if (gr && gr.risk) ipNeu('bewertung', 'ai_risk', gr.risk);
  }
  /* v6550 · Detailgrad am Konto (vorgaben-sync.js gleicht ihn mit dem Browser ab) */
  if (g.detailgrad && String(keys[DG_SCHLUESSEL] || '') !== String(g.detailgrad)) {
    keysSetzen[DG_SCHLUESSEL] = String(g.detailgrad);
    zeilen.push({ schritt: 'detailgrad', feld: DG_SCHLUESSEL, wort: 'Detailgrad', alt: dgName(keys[DG_SCHLUESSEL]) || 'noch nicht am Konto (es gilt der Stand im Browser)', neu: DG_NAME[g.detailgrad] });
  }
  /* v6550 · Ersteinrichtung erledigt: nur wenn alle Schritte beantwortet sind und der Merker am Konto fehlt */
  if (g.abschliessen === true && !(sd && sd.onboarding_fertig)) {
    fertigSetzen = true;
    zeilen.push({ schritt: 'abschluss', feld: 'onboarding_fertig', wort: 'Einrichtungsfenster der App', alt: 'kommt beim nächsten Öffnen', neu: 'erledigt (Aussehen und Rundgang wählst du in der App)' });
  }
  return { ipSetzen, ipLoeschen, keysSetzen, keysLoeschen, zeilen, sdSetzen, fertigSetzen };
}
function _setName(id) { const s = anlegerprofile().find((x) => x.id === id); return s ? s.name : (id === 'eigen' ? 'Eigenes' : 'nicht gewählt'); }
function _presetName(k) { const p = bewertungsprofile().find((x) => x.key === k); return p ? p.label : (k === 'custom' ? 'Eigene Gewichte' : String(k || 'Ausgewogen')); }

/** Den Blob am Konto schreiben (wie flowProfil.blobNeu und steuerung.schluesselSetzen). Nur das eigene Konto. */
async function schreiben(userId, p) {
  const stand = new Date(deps().jetzt()).toISOString();
  /* v6550 · Stammdaten und Merker „Ersteinrichtung erledigt“ (user_settings stammdaten, js/konto-stammdaten.js) */
  if (Object.keys(p.sdSetzen || {}).length || p.fertigSetzen) {
    const sd = await _stammdaten(userId);
    const neuSd = Object.assign({}, sd || { nutzer: userId });
    neuSd.settings = Object.assign({}, (sd && sd.settings) || {}, p.sdSetzen || {});
    if (p.fertigSetzen && !neuSd.onboarding_fertig) neuSd.onboarding_fertig = stand;
    /* neu angelegt: die App führt ihre lokalen Felder dazu, statt sie zu ersetzen (konto-stammdaten.js mcp_angelegt) */
    if (!sd || sd.mcp_angelegt) neuSd.mcp_angelegt = { am: (sd && sd.mcp_angelegt && sd.mcp_angelegt.am) || stand, felder: Array.from(new Set(((sd && sd.mcp_angelegt && sd.mcp_angelegt.felder) || []).concat(Object.keys(p.sdSetzen || {})))) };
    await deps().query("INSERT INTO user_settings (user_id, schluessel, wert, updated_at) VALUES ($1, 'stammdaten', $2::jsonb, NOW()) "
      + 'ON CONFLICT (user_id, schluessel) DO UPDATE SET wert = $2::jsonb, updated_at = NOW()', [userId, JSON.stringify(neuSd)]);
  }
  if (!p.ipSetzen || (!Object.keys(p.ipSetzen).length && !p.ipLoeschen.length && !Object.keys(p.keysSetzen).length && !p.keysLoeschen.length)) return true;
  const bv = await _vorgaben(userId);
  const keys = Object.assign({}, (bv && bv.keys) || {});
  const ip = _json(keys.dp_investment_profile) || {};
  Object.keys(p.ipSetzen).forEach((k) => { ip[k] = p.ipSetzen[k]; });
  p.ipLoeschen.forEach((k) => { delete ip[k]; });
  const ipGeaendert = Object.keys(p.ipSetzen).concat(p.ipLoeschen);
  if (ipGeaendert.length) keys.dp_investment_profile = JSON.stringify(ip);
  Object.keys(p.keysSetzen).forEach((k) => { keys[k] = String(p.keysSetzen[k]); });
  p.keysLoeschen.forEach((k) => { delete keys[k]; });
  const neu = Object.assign({}, bv || { nutzer: userId }, { keys: keys, stand: stand });
  if (!bv || bv.flow_angelegt) {
    const alt = (bv && bv.flow_angelegt) || {};
    neu.flow_angelegt = { am: alt.am || stand, felder: Array.from(new Set((alt.felder || []).concat(ipGeaendert))) };
  }
  const m = Object.assign({}, (bv && bv.mcp_gesetzt) || {});
  Object.keys(p.keysSetzen).forEach((k) => { m[k] = { wert: String(p.keysSetzen[k]), am: stand }; });
  p.keysLoeschen.forEach((k) => { delete m[k]; });
  neu.mcp_gesetzt = m;
  await deps().query("INSERT INTO user_settings (user_id, schluessel, wert, updated_at) VALUES ($1, 'browser_vorgaben', $2::jsonb, NOW()) "
    + 'ON CONFLICT (user_id, schluessel) DO UPDATE SET wert = $2::jsonb, updated_at = NOW()', [userId, JSON.stringify(neu)]);
  return true;
}

async function _stand(userId) {
  const bv = await _vorgaben(userId);
  const keys = (bv && bv.keys) || {};
  const sd = await _stammdaten(userId);
  return { bv: bv, keys: keys, ip: _json(keys.dp_investment_profile) || {}, sd: sd, maxStufe: await _partnerStufe(userId) };
}

async function einrichtung_gefuehrt(ctx, a) {
  a = a || {};
  const st = await _stand(ctx.userId);
  const { gueltig, abgewiesen } = pruefeAntworten(a.antworten, { maxStufe: st.maxStufe });
  const ueber = new Set(Array.isArray(a.ueberspringen) ? a.ueberspringen.map(String) : []);
  const vor = konst().investment_vorgaben || {};
  const sdSet = (st.sd && st.sd.settings) || {};
  const beantwortet = {
    daten: !!gueltig.plz_wohnort || Object.keys(SD_FELDER).some((k) => gueltig[k] != null),
    anlegerprofil: !!gueltig.anlegerprofil || ['zinsbindung_default', 'zins_margin', 'tilgung_default', 'ek_quote_default', 'max_ltv', 'mietausfall_pct', 'min_dscr', 'zins_modus'].some((k) => gueltig[k] != null),
    steuer: ['veranlagung', 'kirchensteuer', 'grenzsteuersatz'].some((k) => gueltig[k] != null),
    bewertung: !!gueltig.bewertungsprofil,
    detailgrad: !!gueltig.detailgrad,
    verbindungen: ueber.has('verbindungen') || a.verbindungen_gesehen === true
  };
  const setzbar = SCHRITTE.filter((s) => !s.app);
  const offen = setzbar.filter((s) => !beantwortet[s.id] && !ueber.has(s.id));
  let aktuell = a.schritt ? SCHRITTE.find((s) => s.id === String(a.schritt)) : null;
  if (!aktuell) aktuell = offen[0] || null;
  /* v6550 · alle Schritte durch (beantwortet oder übersprungen): das Speichern schließt die Ersteinrichtung der App mit ab */
  if (!offen.length) gueltig.abschliessen = true;
  const p = plan(gueltig, st.keys, st.ip, st.sd);
  const setGemerkt = st.keys.dp_std_set || null;
  const presetJetzt = st.keys.dp_dealscore2_preset || 'balanced';

  const aus = { ok: true, art: 'einrichtung', version: VERSION, marke: await _marke(ctx.userId),
    eingerichtet: !!(st.bv && st.bv.keys && (st.keys.dp_std_set || st.keys.dp_investment_profile)),
    schritte: SCHRITTE.map((s) => ({ id: s.id, titel: s.titel, kurz: s.kurz, nur_app: !!s.app || undefined,
      stand: s.app ? 'app' : (beantwortet[s.id] ? 'fertig' : (ueber.has(s.id) ? 'uebersprungen' : 'offen')), aktuell: aktuell && aktuell.id === s.id || undefined,
      link: s.zu ? appLink(ctx, { zu: s.zu }) : (s.app || s.tab ? appLink(ctx, { zu: 'einstellungen', tab: s.tab || 'darstellung' }) : undefined) })),
    fortschritt: { schritte: setzbar.length, fertig: setzbar.filter((s) => beantwortet[s.id]).length, uebersprungen: setzbar.filter((s) => ueber.has(s.id) && !beantwortet[s.id]).length },
    angenommen: Object.keys(gueltig).length ? gueltig : undefined,
    abgewiesen: abgewiesen.length ? abgewiesen : undefined,
    aktuell: { anlegerprofil: _setName(setGemerkt), bewertungsprofil: st.keys.dp_dealscore_eigen === '1' ? 'Eigene Gewichte' : _presetName(presetJetzt),
      detailgrad: dgName(st.keys[DG_SCHLUESSEL]) || 'noch nicht am Konto', detailgrad_max: st.maxStufe ? DG_NAME[st.maxStufe] : undefined,
      einrichtung_app: st.sd && st.sd.onboarding_fertig ? 'erledigt' : 'offen' } };

  if (aktuell) {
    const s = { id: aktuell.id, titel: aktuell.titel, satz: aktuell.satz };
    if (aktuell.id === 'daten') {
      s.fragen = [{ feld: 'plz_wohnort', bezeichnung: 'PLZ deines Wohnorts', einheit: 'Text', hilfe: 'Nur für die Grunderwerbsteuer-Vorbelegung, wenn ein Objekt noch keine PLZ hat.',
        steht_auf: st.ip.bundesland ? 'Bundesland ' + st.ip.bundesland : undefined }]
        .concat(Object.keys(SD_FELDER).map((k) => ({ feld: k, bezeichnung: SD_FELDER[k].wort, einheit: 'Text', steht_auf: sdSet[SD_FELDER[k].k] ? String(sdSet[SD_FELDER[k].k]) : undefined,
          hilfe: k === 'name' ? 'Steht als Absender auf deinen PDFs. Alles freiwillig, leer lassen geht.' : undefined })));
      s.in_der_app = { text: 'Logo, Steuernummer und USt-ID für die PDFs', link: appLink(ctx, { zu: 'einstellungen', tab: 'profil' }) };
    } else if (aktuell.id === 'detailgrad') {
      const jetzt = parseInt(st.keys[DG_SCHLUESSEL], 10) || null;
      s.karten = detailgradStufen().map((d) => ({ wert: d.n, titel: d.name, satz: d.fuer, unter: d.unter,
        gewaehlt: (gueltig.detailgrad || jetzt) === d.n || undefined,
        gesperrt: st.maxStufe && d.n > st.maxStufe ? 'Dein Partner hat höchstens ' + DG_NAME[st.maxStufe] + ' freigegeben.' : undefined }));
      s.steht_auf = jetzt ? DG_NAME[jetzt] : 'noch nicht gesetzt, bis dahin gilt der Stand im Browser';
      s.in_der_app = { text: 'Auch umschaltbar in der App unter Einstellungen, Mein Profil', link: appLink(ctx, { zu: 'einstellungen', tab: 'standardwerte' }) };
    } else if (aktuell.id === 'aussehen' || aktuell.id === 'hilfe') {
      s.in_der_app = { text: aktuell.id === 'hilfe' ? 'Rundgang und Pilot in der App' : 'Aussehen in der App wählen', link: aktuell.zu ? appLink(ctx, { zu: aktuell.zu }) : appLink(ctx, { zu: 'einstellungen', tab: aktuell.tab }) };
      s.fragen = [];
    } else if (aktuell.id === 'anlegerprofil') {
      s.karten = anlegerprofile().map((x) => ({ wert: x.id, titel: x.name, satz: x.txt, gewaehlt: (gueltig.anlegerprofil || setGemerkt) === x.id || undefined,
        werte: Object.keys(x.werte || {}).map((wk) => ({ wort: IP_WORT[SET_FELD[wk]] || wk, wert: zeigWert(SET_FELD[wk], String(x.werte[wk]).trim() === '' ? null : Number(x.werte[wk])) })),
        bewertung: _presetName(x.ds) })).concat([{ wert: 'eigen', titel: 'Selbst festlegen', satz: 'Zins, Tilgung, Eigenkapital und Grenzen einzeln einstellen.', gewaehlt: gueltig.anlegerprofil === 'eigen' || undefined }]);
      s.fragen = ['zins_modus', 'zins_override', 'zinsbindung_default', 'zins_margin', 'tilgung_default', 'ek_quote_default', 'max_ltv', 'mietausfall_pct', 'min_dscr'].map((k) => {
        if (k === 'zins_modus') return { feld: k, bezeichnung: 'Zinssatz', einheit: 'Auswahl', erlaubte_werte: [{ wert: 'markt', text: 'Indikativer Marktzins von DealPilot' }, { wert: 'eigen', text: 'Eigener Zinssatz' }],
          steht_auf: st.ip.zins_override != null && st.ip.zins_override !== '' ? 'eigen' : 'markt', nur_bei: 'eigen' };
        const f = FELDER[k];
        return { feld: k, bezeichnung: f.wort, einheit: f.werte ? 'Auswahl' : f.einheit, erlaubte_werte: f.werte ? f.werte.map((w) => ({ wert: w, text: f.texte ? f.texte[w] : de(w) + (f.einheit ? ' ' + f.einheit : '') })) : undefined,
          min: f.min, max: f.max, steht_auf: zeigWert(k, st.ip[k], vor[k]), nur_bei: 'eigen' };
      });
    } else if (aktuell.id === 'steuer') {
      s.fragen = [
        { feld: 'veranlagung', bezeichnung: 'Veranlagung', einheit: 'Auswahl', erlaubte_werte: [{ wert: 'einzel', text: 'Einzelveranlagung' }, { wert: 'splitting', text: 'Zusammenveranlagung (Splitting)' }], steht_auf: zeigWert('splitting', st.ip.splitting === true ? true : (st.ip.splitting === false ? false : null)) },
        { feld: 'kirchensteuer', bezeichnung: 'Kirchensteuer', einheit: 'Auswahl', erlaubte_werte: FELDER.kirchensteuer.werte.map((w) => ({ wert: w, text: FELDER.kirchensteuer.texte[w] })), steht_auf: zeigWert('kirchensteuer', st.ip.kirchensteuer) },
        { feld: 'grenzsteuersatz', bezeichnung: 'Grenzsteuersatz', einheit: '%', min: 0, max: 55, steht_auf: zeigWert('grenzsteuersatz', st.ip.grenzsteuersatz, vor.grenzsteuersatz),
          hilfe: 'Kennst du ihn nicht, nimm die Vorgabe oder lass ihn in der App aus dem zu versteuernden Einkommen schätzen.' }];
      s.in_der_app = { text: 'Grenzsteuersatz aus dem zu versteuernden Einkommen schätzen (Einkommen bleibt in der App)', link: appLink(ctx, { zu: 'einstellungen', tab: 'steuer' }) };
    } else if (aktuell.id === 'bewertung') {
      const vorschlag = gueltig.anlegerprofil && gueltig.anlegerprofil !== 'eigen' ? (anlegerprofile().find((x) => x.id === gueltig.anlegerprofil) || {}).ds : null;
      const haupt = { balanced: 1, conservative: 1, optimistic: 1 };
      s.karten = bewertungsprofile().map((x) => ({ wert: x.key, titel: x.label, satz: x.description, haupt: !!haupt[x.key] || undefined,
        gewaehlt: (gueltig.bewertungsprofil || vorschlag || presetJetzt) === x.key || undefined,
        grenzen: grenzen()[x.key] ? { dscr: grenzen()[x.key].dscr, ltv: grenzen()[x.key].ltv, ek: grenzen()[x.key].ek } : undefined }));
      if (vorschlag) s.vorschlag = { wert: vorschlag, text: 'Dein Anlegerprofil setzt ' + _presetName(vorschlag) + '. Willst du einen Schwerpunkt setzen, wähle ein anderes, die Rechenwerte bleiben.' };
    } else if (aktuell.id === 'verbindungen') {
      let liste = [];
      try { const r = await deps().integrationen(ctx); liste = ((r && r.integrationen) || []).filter((x) => /vivi|immometrica|makler_hub|telegram/.test(x.art)); } catch (e) { liste = []; }
      s.verbindungen = liste.map((x) => ({ art: x.art, name: x.name, stand: x.stand, link: x.link || null, naechster_schritt: x.naechster_schritt || null }));
      s.fragen = [];
    }
    aus.schritt = s;
  }
  aus.zusammenfassung = p.zeilen;
  aus.alle_beantwortet = !offen.length;
  if (p.zeilen.length && (!offen.length || a.jetzt_speichern === true)) {
    aus.speichern = await _rueck(ctx, 'einrichtung_speichern', { antworten: gueltig });
    if (aus.speichern.bestaetigung_noetig) { aus.bestaetigung_noetig = true; aus.frage = aus.speichern.frage; aus.naechster_aufruf = aus.speichern.naechster_aufruf; aus.gueltig_bis = aus.speichern.gueltig_bis; }
  }
  aus.link = appLink(ctx, { zu: 'einstellungen', tab: 'investment' });
  aus.hinweis = (aktuell ? 'Stell dem Nutzer den Schritt „' + aktuell.titel + '“ (karten bzw. fragen mit Einheit und erlaubten Werten). Mit seinen Antworten '
      + 'einrichtung_gefuehrt erneut aufrufen, mit ALLEN bisherigen antworten. Weiß er etwas nicht, den Schritt in ueberspringen. Nie selbst einen Wert annehmen. ' : 'Alle Schritte sind beantwortet. ')
    + (aus.bestaetigung_noetig ? 'Zeig die zusammenfassung (alt und neu) und frag, ob gespeichert werden soll. Erst nach dem Ja genau naechster_aufruf senden. ' : '')
    + 'Aussehen und Rundgang nur in der App (Links), Logo und Steuernummer ebenso. Keine Zugangsdaten im Chat.';
  return aus;
}

async function einrichtung_speichern(ctx, a) {
  a = a || {};
  const st = await _stand(ctx.userId);
  const { gueltig, abgewiesen } = pruefeAntworten(a.antworten, { maxStufe: st.maxStufe });
  const p = plan(gueltig, st.keys, st.ip, st.sd);
  const link = appLink(ctx, { zu: 'einstellungen', tab: 'investment' });
  if (!p.zeilen.length) {
    return { ok: false, bestaetigbar: false, art: 'einrichtung', ansicht: 'unveraendert', abgewiesen: abgewiesen.length ? abgewiesen : undefined,
      hinweis: 'Nichts zu ändern: die Einstellungen stehen schon so' + (abgewiesen.length ? ', oder die Antworten passen nicht (abgewiesen)' : '') + '.' };
  }
  if (a.bestaetigt !== true) {
    return { ok: false, rueckfrage: true, vorschau: true, art: 'einrichtung', ansicht: 'rueckfrage', zusammenfassung: p.zeilen, abgewiesen: abgewiesen.length ? abgewiesen : undefined,
      bestaetigungsfrage: 'Soll ich diese ' + p.zeilen.length + (p.zeilen.length === 1 ? ' Einstellung' : ' Einstellungen') + ' in DealPilot speichern? '
        + p.zeilen.map((z) => z.wort + ': ' + z.alt + ' auf ' + z.neu).join(', ') + '.' };
  }
  await schreiben(ctx.userId, p);
  return { ok: true, art: 'einrichtung', ansicht: 'gespeichert', gespeichert: true, zusammenfassung: p.zeilen, link: link,
    hinweis: 'Gespeichert am Konto. Die App übernimmt die Werte beim nächsten Laden (ein offenes DealPilot-Fenster einmal neu laden). '
      + 'Bestehende Objekte behalten ihre Werte, die Vorgaben gelten für neue Objekte und Quick-Checks.'
      + (p.keysSetzen[DG_SCHLUESSEL] ? ' Der Detailgrad gilt für alle Objekte und auf jedem Gerät, mit dem du dich anmeldest.' : '') };
}

/* ═══ Start ═════════════════════════════════════════════════════════════ */
async function dealpilot_start(ctx) {
  const st = await _stand(ctx.userId);
  let objekte = null;
  objekte = await require('../eigeneObjekte').anzahl(ctx.userId, deps().query);   /* v6530 · ohne Kundenstände */
  const eingerichtet = !!(st.keys.dp_std_set || st.keys.dp_investment_profile);
  const W = deps().werkzeuge();
  const hoch = !!(W.finde && W.finde('unterlagen_hochladen'));
  return { ok: true, art: 'start', version: VERSION, marke: await _marke(ctx.userId),
    titel: 'Womit willst du starten?',
    wege: [
      { id: 'einrichten', titel: 'DealPilot einrichten', satz: 'Anlegerprofil, Finanzierung, Steuer und Bewertung Schritt für Schritt.', werkzeug: 'einrichtung_gefuehrt', arguments: {},
        stand: eingerichtet ? 'eingerichtet, Anlegerprofil ' + _setName(st.keys.dp_std_set) : 'noch nicht eingerichtet' },
      { id: 'neu', titel: 'Neues Objekt', satz: 'Zum Vermieten oder selbst nutzen, dann Daten aufnehmen.', werkzeug: 'objekt_neu', arguments: {} },
      { id: 'quickcheck', titel: 'Quick-Check', satz: 'Sechs Zahlen, Urteil in 30 Sekunden.', werkzeug: 'quickcheck_gefuehrt', arguments: {} }],
    unterlagen: hoch ? { werkzeug: 'unterlagen_hochladen', satz: 'Unterlagen hast du schon? Lade sie hoch, DealPilot liest sie aus.' } : null,
    /* v7600 · die fertigen Fragen der App als Auswahl (fragen_auswahl) */
    fragen: { werkzeug: 'fragen_auswahl', satz: 'Du willst lieber gleich fragen? Hier sind fertige Fragen zum Antippen.' },
    konto: { objekte: objekte, eingerichtet: eingerichtet, anlegerprofil: _setName(st.keys.dp_std_set), bewertungsprofil: _presetName(st.keys.dp_dealscore2_preset || 'balanced'),
      detailgrad: dgName(st.keys[DG_SCHLUESSEL]) || undefined },
    link: appLink(ctx, { zu: 'start' }),
    hinweis: 'Zeig dem Nutzer die drei Wege (wege) und frag, womit er starten will. Dann das werkzeug des Wegs aufrufen. '
      + (eingerichtet ? '' : 'Das Konto ist noch nicht eingerichtet, schlag „DealPilot einrichten“ zuerst vor. ')
      + 'Will er lieber gleich etwas fragen, zeig ihm die fertigen Fragen mit fragen_auswahl. Nichts wird hier gespeichert.' };
}

/* ═══ Neues Objekt: Nutzung und Ziel wie das Fenster „Was hast du vor?“ der App ═══ */
async function objekt_neu(ctx, a) {
  a = a || {};
  const frei = await _eigFrei(ctx.userId);
  const nutzung = a.nutzung === 'eigen' || a.nutzung === 'vermieten' ? a.nutzung : null;
  const ziel = ['quickcheck', 'objekt', 'hauscheck'].indexOf(a.ziel) >= 0 ? a.ziel : null;
  const aus = { ok: true, art: 'neu', version: VERSION, marke: await _marke(ctx.userId), nutzung: nutzung, ziel: ziel,
    fragen: [
      { id: 'nutzung', titel: 'Wofür ist das Objekt?', karten: [
        { wert: 'vermieten', titel: 'Vermieten', satz: 'Kapitalanlage mit Rendite, Cashflow und Investor-Score.' },
        { wert: 'eigen', titel: 'Selbst nutzen', satz: 'Eigenes Zuhause mit Haus-Score und Leistbarkeit.', gesperrt: frei ? undefined : 'Der Eigennutzer-Modus ist noch in der Vorschau und für dein Konto nicht freigeschaltet.' }] },
      { id: 'ziel', titel: 'Was willst du machen?', karten: nutzung === 'eigen'
        ? [{ wert: 'hauscheck', titel: 'Haus-Check', satz: 'Kaufpreis, Fläche, Baujahr, Ort und Eigenkapital. Haus-Score und Leistbarkeit sofort.' },
          { wert: 'objekt', titel: 'Komplettes Objekt anlegen', satz: 'Schritt für Schritt erfassen und als selbst genutzt speichern.' }]
        : [{ wert: 'quickcheck', titel: 'Quick-Check', satz: 'Sechs Zahlen, Urteil in 30 Sekunden. Nichts wird gespeichert.' },
          { wert: 'objekt', titel: 'Komplettes Objekt anlegen', satz: 'Schritt für Schritt erfassen, am Ende eine Rückfrage zum Speichern.' }] }] };
  if (nutzung === 'eigen' && !frei) {
    aus.ok = false; aus.gesperrt = 'vorschau';
    aus.hinweis = 'Selbst nutzen ist für dieses Konto noch nicht freigeschaltet (Vorschau). Biete Vermieten an.';
    return aus;
  }
  if (nutzung === 'eigen' && ziel === 'quickcheck') aus.ziel = 'hauscheck';
  if (nutzung === 'vermieten' && ziel === 'hauscheck') aus.ziel = 'quickcheck';
  const z = aus.ziel;
  if (nutzung && z) {
    aus.weiter = z === 'objekt' ? { werkzeug: 'objekt_gefuehrt', arguments: nutzung === 'eigen' ? { nutzung: 'eigen' } : {} }
      : (z === 'hauscheck' ? { werkzeug: 'haus_check', arguments: {} } : { werkzeug: 'quickcheck_gefuehrt', arguments: {} });
    aus.hinweis = 'Die Wahl steht: ' + (nutzung === 'eigen' ? 'Selbst nutzen' : 'Vermieten') + ', ' + (z === 'objekt' ? 'komplettes Objekt' : z === 'hauscheck' ? 'Haus-Check' : 'Quick-Check')
      + '. Ruf jetzt ' + aus.weiter.werkzeug + ' mit den arguments auf. Nichts wird hier gespeichert.';
  } else {
    aus.hinweis = 'Frag zuerst nach der Nutzung (Vermieten oder Selbst nutzen), dann nach dem Ziel, und ruf objekt_neu mit beiden auf. Gesperrte Karten nicht anbieten.';
  }
  return aus;
}

/* ═══ Quick-Check geführt: die Pflichtangaben des Quick-Checks (quickcheck.pflichtPruefen) als sechs Schritte ═══ */
const QC_SCHRITTE = [
  { id: 'kaufpreis', felder: ['kaufpreis'], titel: 'Kaufpreis', einheit: 'Euro' },
  { id: 'miete', felder: ['nettokaltmiete_monat'], titel: 'Nettokaltmiete', einheit: 'Euro im Monat' },
  { id: 'flaeche', felder: ['wohnflaeche'], titel: 'Wohnfläche', einheit: 'm²' },
  { id: 'lage', felder: ['plz', 'ort'], titel: 'PLZ und Ort', einheit: 'Text' },
  { id: 'hausgeld', felder: ['hausgeld_monat'], titel: 'Hausgeld bzw. Bewirtschaftung', einheit: 'Euro im Monat' },
  { id: 'umlage', felder: ['nicht_umlagefaehig_prozent', 'nicht_umlagefaehig_jahr'], eins: true, titel: 'Nicht umlagefähiger Anteil', einheit: 'Prozent vom Hausgeld' }
];
function _qcEingaben(a) {
  const QC = deps().qc(), x = {};
  Object.keys(QC.PARAMETER.properties).forEach((k) => { if (a[k] != null && a[k] !== '') x[k] = a[k]; });
  return x;
}
/* v7680 · Marcel 12.12.2026: „im Quick-Check öffnet er immer das Formular. er sollte auch fragen wie: Dokumente hochladen, aus
   ImmoMetrica und auch welche Stufe des Marktberichtes“. Ohne jede Angabe und ohne weg kommt zuerst die Wahl: vier Wege (hochladen,
   Exposé-Text, ImmoMetrica, Zahlen selbst) und die Frage nach dem Marktbericht danach (ohne, Stufe 1 bis 3, später). Der Knopf
   schickt den Weg mit der gewählten Stufe als Bitte in den Chat. Preise nennt erst marktbericht_preis, nie diese Wahl. */
const QC_WEGE = [
  { id: 'hochladen', titel: 'Exposé oder Unterlagen hochladen', kurz: 'PDF oder Fotos, ich lese die Zahlen aus.',
    sag: 'Ich will ein Exposé oder Unterlagen für den Quick-Check hochladen. Gib mir den Link zum Hochladen und mach danach den Quick-Check daraus. Frag nach, was fehlt.' },
  { id: 'text', titel: 'Exposé-Text einfügen', kurz: 'Text aus dem Inserat in den Chat kopieren.',
    sag: 'Ich füge dir den Text des Exposés ein. Lies die Zahlen aus und mach den Quick-Check daraus. Frag nach, was fehlt, statt zu schätzen.' },
  { id: 'immometrica', titel: 'Angebot aus ImmoMetrica', kurz: 'Aus deinen Suchaufträgen ein Angebot wählen.',
    sag: 'Zeig mir die neuen Angebote aus meinen ImmoMetrica-Suchaufträgen. Ich wähle eins aus, dann mach den Quick-Check damit.' },
  { id: 'formular', titel: 'Zahlen selbst eingeben', kurz: 'Sechs Angaben, Schritt für Schritt.',
    sag: 'Frag mich die Zahlen für den Quick-Check Schritt für Schritt ab.' }];
const QC_MB = [
  { id: 'ohne', titel: 'Ohne Marktbericht', kurz: 'kostenlos', zusatz: '' },
  { id: '1', titel: 'Stufe 1', kurz: 'Marktpreisindikation: Lage und Preisspanne',
    zusatz: ' Danach will ich einen Marktbericht in Stufe 1 (Marktpreisindikation). Nenn mir vorher den Preis, abgerufen wird erst nach meinem Ja.' },
  { id: '2', titel: 'Stufe 2', kurz: 'Erweiterte Marktpreisindikation: dazu Zustand und Qualität, engere Spanne',
    zusatz: ' Danach will ich einen Marktbericht in Stufe 2 (Erweiterte Marktpreisindikation). Nenn mir vorher den Preis, abgerufen wird erst nach meinem Ja.' },
  { id: '3', titel: 'Stufe 3', kurz: 'Wertermittlung nach ImmoWertV: Boden-, Ertrags- und Sachwert',
    zusatz: ' Danach will ich einen Marktbericht in Stufe 3 (Wertermittlung nach ImmoWertV). Nenn mir vorher den Preis, abgerufen wird erst nach meinem Ja.' },
  { id: 'spaeter', titel: 'Entscheide ich später', kurz: 'nach dem Ergebnis',
    zusatz: ' Frag mich nach dem Ergebnis, ob ich einen Marktbericht will und welche Stufe.' }];

async function quickcheck_gefuehrt(ctx, a) {
  a = a || {};
  const QC = deps().qc();
  const ein = _qcEingaben(a);
  const fehlt = QC.pflichtPruefen(ein);
  if (!a.weg && fehlt.length >= QC.pflichtPruefen({}).length && a.bestand !== true && !a.schritt) {
    return { ok: true, art: 'qc_gefuehrt', version: VERSION, marke: await _marke(ctx.userId), fertig: false, wahl: 'weg',
      titel: 'Quick-Check: wie willst du starten?', satz: 'Wähl, woher die Zahlen kommen. Und ob du danach einen Marktbericht willst.',
      wege: QC_WEGE.map((w) => Object.assign({}, w)), marktbericht: { frage: 'Marktbericht danach?', vorgabe: 'spaeter', stufen: QC_MB.map((m) => Object.assign({}, m)) },
      hinweis: 'Noch nichts gerechnet. Zeig die vier Wege und die Frage zum Marktbericht und warte auf die Wahl des Nutzers (ohne Ansicht: Wege nummeriert, '
        + 'dann die Stufen). Hochladen: unterlagen_hochladen. Exposé-Text: expose_text_einlesen. ImmoMetrica: immometrica_treffer und immometrica_angebote. '
        + 'Zahlen selbst: quickcheck_gefuehrt mit weg formular. Eine Stufe des Marktberichts erst nach dem Quick-Check mit marktbericht_preis bzw. '
        + 'marktpreis_ohne_objekt ansagen, abrufen nur nach dem Ja des Nutzers.' };
  }
  const fehltFeld = new Set(fehlt.map((f) => f.feld));
  const frage = {}; QC.pflichtPruefen({}).forEach((f) => { frage[f.feld] = f.frage; });
  frage.nicht_umlagefaehig_prozent = frage.nicht_umlagefaehig_prozent || 'Welcher Anteil davon ist nicht umlagefähig?';
  const fertigS = (s) => (s.eins ? !fehltFeld.has('nicht_umlagefaehig_prozent') : s.felder.every((f) => !fehltFeld.has(f)));
  const schritte = QC_SCHRITTE.map((s) => ({ id: s.id, titel: s.titel, stand: fertigS(s) ? 'fertig' : 'offen' }));
  const marke = await _marke(ctx.userId);
  if (fehlt.length) {
    const s = QC_SCHRITTE.find((x) => x.id === a.schritt && !fertigS(x)) || QC_SCHRITTE.find((x) => !fertigS(x));
    s && (schritte.find((x) => x.id === s.id).aktuell = true);
    return { ok: true, art: 'qc_gefuehrt', version: VERSION, marke: marke, fertig: false, bestand: a.bestand === true || undefined, schritte: schritte,
      fortschritt: { schritte: QC_SCHRITTE.length, fertig: schritte.filter((x) => x.stand === 'fertig').length },
      schritt: s ? { id: s.id, titel: s.titel, frage: frage[s.felder[0]], felder: s.felder.map((f) => ({ feld: f, frage: frage[f] || f,
        einheit: f === 'nicht_umlagefaehig_jahr' ? 'Euro im Jahr' : (f === 'plz' ? 'fünfstellig' : (f === 'ort' ? 'Text' : s.einheit)), alternative: s.eins && f === 'nicht_umlagefaehig_jahr' || undefined })) } : null,
      eingaben: ein,
      optional: ['objektart', 'baujahr', 'zustand', 'lageklasse', 'eigenkapital', 'zins', 'tilgung'],
      hinweis: 'Noch nichts gerechnet. Frag den Nutzer nach „' + (s ? s.titel : '') + '“ (frage), oder nach allen sechs auf einmal, nimm nichts an. '
        + 'Dann quickcheck_gefuehrt mit ALLEN bisherigen Angaben erneut aufrufen. Nach dem letzten Schritt rechnet derselbe Quick-Check wie in der App.' };
  }
  const opt = { bestand: a.bestand === true };
  /* derselbe Eintrag wie quickcheck_auswertung im Connector, mit der Hülle der Marktpreisindikation (steuerung.qcHuelle, nur wenn am Konto eingeschaltet) */
  const qcW = deps().werkzeuge().finde('quickcheck_auswertung');
  const e = await (qcW && typeof qcW.fn === 'function' ? qcW.fn : QC.quickcheck_auswertung)(ctx, ein, opt);
  if (!e || e.ok === false) return Object.assign({}, e || {}, { ok: false, art: 'qc_gefuehrt', qc_art: e && e.art, fertig: false, schritte: schritte, eingaben: ein, marke: marke });
  const s = e.ersteinschaetzung || {}, v = e.verhandlung || {};
  const kurz = { score: s.score, stufe: s.stufe || null, ueberschrift: s.ueberschrift, begruendung: s.begruendung, ampel: s.ampel,
    urteil: v.urteil ? { wort: v.urteil.wort, begruendung: v.urteil.begruendung, verdict: v.urteil.verdict } : null,
    ampeln: (e.pruefsteine || []).map((p) => ({ titel: p.titel, ampel: p.ampel, wert: p.wert, unter: p.unter })),
    zielkaufpreis: opt.bestand ? null : (v.zielkaufpreis && v.zielkaufpreis.stufe1 ? { betrag: v.zielkaufpreis.stufe1.betrag, grenze: v.zielkaufpreis.stufe1.grenze, text: v.zielkaufpreis.stufe1.text, nachlass: v.verhandlungsspanne || null } : null),
    kennzahlen: { bruttorendite_pct: e.kennzahlen.bruttorendite_pct, cashflow_monat: e.kennzahlen.cashflow_monat, dscr: e.kennzahlen.dscr, kaufpreis: e.kennzahlen.kaufpreis } };
  return Object.assign({}, e, { art: 'qc_gefuehrt', qc_art: e.art, fertig: true, bestand: opt.bestand || undefined, schritte: schritte, marke: marke, kurz: kurz,
    hinweis: e.hinweis + ' Ansicht mit Score-Dial und Ampeln. ' + (opt.bestand ? 'Im Bestand: Halten und optimieren, kein Zielkaufpreis. ' : '')
      + 'Als Objekt anlegen nur nach dem Ja des Nutzers über quickcheck_uebernehmen (uebernehmen_argumente).' });
}

/* ═══ Haus-Check (Selbst nutzen): Eigennutzer-Kern der App ═══ */
const HC_ARTEN = ['EFH', 'ZFH', 'DHH', 'RH', 'ETW'];
const HC_ZUSTAND = ['unsaniert', 'teilweise', 'ueberwiegend', 'kernsaniert'];
const HC_SCHRITTE = [
  { id: 'kaufpreis', feld: 'kaufpreis', titel: 'Kaufpreis', frage: 'Wie hoch ist der Kaufpreis?', einheit: 'Euro' },
  { id: 'flaeche', feld: 'wohnflaeche', titel: 'Wohnfläche', frage: 'Wie groß ist die Wohnfläche in m²?', einheit: 'm²' },
  { id: 'baujahr', feld: 'baujahr', titel: 'Baujahr', frage: 'Aus welchem Jahr ist das Haus?', einheit: 'Jahr' },
  { id: 'art', feld: 'objektart', titel: 'Hausart', frage: 'Was für ein Objekt ist es?', einheit: 'Auswahl', werte: HC_ARTEN },
  { id: 'lage', feld: 'plz', titel: 'PLZ und Ort', frage: 'Welche Postleitzahl und welcher Ort?', einheit: 'fünfstellig' },
  { id: 'ek', feld: 'eigenkapital', titel: 'Eigenkapital', frage: 'Wie viel Eigenkapital bringst du mit?', einheit: 'Euro' }
];
async function _hausDaten(plz, ort, bj, wfl, art) {
  const d = { zinsFn: () => null, mieteQm: null, makro: null, leer: null, bev: null, gebiet: null, quelle: 'keine' };
  let bz = null;
  try { bz = await deps().bauzins(); } catch (e) { bz = null; }
  const QC = deps().qc();
  d.zinsFn = (ltv, bindung) => QC.zinsAusMarkt(bz, bindung || 10, ltv);
  d.zinsLive = !!(bz && bz.quelle === 'live');
  try {
    const r = await deps().schnell({ plz: plz, ort: ort || '', baujahr: bj, wfl: wfl, objektart: String(art || '').toLowerCase() });
    const j = r && r.status === 200 ? r.d : null;
    if (j) {
      if (j.vergleichsmiete && j.vergleichsmiete.qm) {
        d.mieteQm = j.vergleichsmiete.qm;
        d.quelle = j.vergleichsmiete.quelle === 'mietspiegel' ? 'Mietspiegel' : 'DealPilot-Näherung' + (j.vergleichsmiete.kalibrierung_text ? ', ' + String(j.vergleichsmiete.kalibrierung_text) : '');
        d.hausZuschlagPct = Number(j.vergleichsmiete.haus_zuschlag_pct) > 0 ? Number(j.vergleichsmiete.haus_zuschlag_pct) : null;
      }
      if (j.vergleichsmiete && !j.vergleichsmiete.qm && j.vergleichsmiete.ende) d.mieteEnde = String(j.vergleichsmiete.ende);
      if (j.makrolage && j.makrolage.wert != null) d.makro = j.makrolage.wert;
      if (j.leerstand && j.leerstand.ton) d.leer = j.leerstand.ton;
      if (j.bevoelkerung && j.bevoelkerung.wert != null) d.bev = j.bevoelkerung.wert;
      if (j.gebiet) d.gebiet = j.gebiet;
      if (j.gemeinde_eindeutig === false) { d.ortUnklar = true; d.gemeinden = Array.isArray(j.gemeinden_zur_plz) ? j.gemeinden_zur_plz.slice(0, 40) : []; }
      if (j.nebenkosten && j.nebenkosten.qm > 0) d.nebenkosten = j.nebenkosten;
    }
  } catch (e) { /* ohne Marktdaten: der Kern rechnet ohne ersparte Miete und Lage und sagt es */ }
  return d;
}
async function haus_check(ctx, a) {
  a = a || {};
  const marke = await _marke(ctx.userId);
  if (!(await _eigFrei(ctx.userId))) {
    return { ok: false, art: 'hauscheck', gesperrt: 'vorschau', marke: marke,
      hinweis: 'Der Haus-Check für Selbstnutzer ist noch in der Vorschau und für dieses Konto nicht freigeschaltet. Nichts gerechnet.' };
  }
  const e = { kaufpreis: zahl(a.kaufpreis), wohnflaeche: zahl(a.wohnflaeche), baujahr: zahl(a.baujahr), objektart: String(a.objektart || '').toUpperCase(),
    plz: /^\d{5}$/.test(String(a.plz || '').trim()) ? String(a.plz).trim() : null, ort: a.ort ? String(a.ort).replace(/[^A-Za-zÄÖÜäöüß .-]/g, '').trim().slice(0, 60) : '',
    eigenkapital: zahl(a.eigenkapital) };
  const ok = { kaufpreis: e.kaufpreis > 0, wohnflaeche: e.wohnflaeche > 0, baujahr: e.baujahr > 1700 && e.baujahr < 2100, objektart: HC_ARTEN.indexOf(e.objektart) >= 0, plz: !!e.plz, eigenkapital: e.eigenkapital != null && e.eigenkapital >= 0 };
  if (String(a.objektart || '').toUpperCase() === 'MFH') {
    return { ok: false, art: 'hauscheck', grund: 'mfh', marke: marke, hinweis: 'Für Mehrfamilienhäuser den Modus Vermieten nutzen (Quick-Check oder komplettes Objekt).' };
  }
  const schritte = HC_SCHRITTE.map((s) => ({ id: s.id, titel: s.titel, stand: ok[s.feld] ? 'fertig' : 'offen' }));
  const offen = HC_SCHRITTE.filter((s) => !ok[s.feld]);
  if (offen.length) {
    const s = HC_SCHRITTE.find((x) => x.id === a.schritt && !ok[x.feld]) || offen[0];
    schritte.find((x) => x.id === s.id).aktuell = true;
    return { ok: true, art: 'hauscheck', version: VERSION, marke: marke, fertig: false, schritte: schritte,
      fortschritt: { schritte: HC_SCHRITTE.length, fertig: HC_SCHRITTE.length - offen.length },
      schritt: { id: s.id, titel: s.titel, frage: s.frage, felder: s.id === 'lage' ? [{ feld: 'plz', frage: 'Postleitzahl', einheit: 'fünfstellig' }, { feld: 'ort', frage: 'Ort', einheit: 'Text' }]
        : [{ feld: s.feld, frage: s.frage, einheit: s.einheit, erlaubte_werte: s.werte }] },
      optional: ['netto_einkommen', 'zustand', 'energieklasse', 'zinsbindung', 'tilgung', 'zins'],
      eingaben: Object.assign({}, a, { netto_einkommen: undefined }),
      hinweis: 'Noch nichts gerechnet. Frag nach „' + s.titel + '“, nimm nichts an, und ruf haus_check mit ALLEN bisherigen Angaben erneut auf. '
        + 'Das Netto-Einkommen ist freiwillig (für die Leistbarkeit) und wird nicht gespeichert.' };
  }
  const E = rk().eigennutzerKern();
  const bindung = [5, 10, 15, 20].indexOf(zahl(a.zinsbindung)) >= 0 ? zahl(a.zinsbindung) : 10;
  const d = await _hausDaten(e.plz, e.ort, Math.round(e.baujahr), Math.round(e.wohnflaeche), e.objektart);
  let grest = null;
  try { const x = require('../botVorgabenService').grestFuerPlz(e.plz); grest = x ? x.satz : null; } catch (x) { grest = null; }
  const zustand = {};
  if (HC_ZUSTAND.indexOf(String(a.zustand || '')) >= 0) zustand.stufe = String(a.zustand);
  if (/^(A\+|[A-H])$/i.test(String(a.energieklasse || ''))) zustand.energieklasse = String(a.energieklasse).toUpperCase();
  const eingang = { kp: e.kaufpreis, wfl: e.wohnflaeche, bj: Math.round(e.baujahr), ek: e.eigenkapital, netto: zahl(a.netto_einkommen) || null, plz: e.plz,
    objektart: e.objektart.toLowerCase(), zustand: Object.keys(zustand).length ? zustand : undefined, bindung: bindung,
    tilgung: zahl(a.tilgung) != null ? zahl(a.tilgung) : undefined, zins_eigen: zahl(a.zins) != null ? zahl(a.zins) : undefined, grest_pct: grest };
  const r = E.rechneDemo(eingang, d);
  if (!r || r.ok === false) return { ok: false, art: 'hauscheck', marke: marke, schritte: schritte, hinweis: (r && (r.hinweis || (r.fehlt ? 'Es fehlt: ' + r.fehlt.join(', ') : ''))) || 'Nicht gerechnet.' };
  const k = r.kern || {};
  return { ok: true, art: 'hauscheck', version: VERSION, marke: marke, fertig: true, schritte: schritte, gespeichert: false,
    haus: { score: r.gesamt, stufe: (() => { try { return Object.assign({}, r.stufe, rk().stufe(r.gesamt)); } catch (x) { return r.stufe; } })(), gruppen: (r.gruppen || []).map((g) => ({ name: g.k, punkte: g.s, text: g.t, ampel: g.ampel || undefined, eigen: g.eigen || undefined })) },
    leistbarkeit: { quote_pct: r.quote, ampel: r.ampel, wohnkosten_monat: k.leistbarkeit ? k.leistbarkeit.wohnkosten : null, aufstellung: k.leistbarkeit ? k.leistbarkeit.aufstellung : [],
      grenzen: k.leistbarkeit ? k.leistbarkeit.grenzen : null, ohne_einkommen: r.quote == null || undefined },
    finanzierung: { zins_pct: r.zins, zins_herkunft: k.finanzierung ? k.finanzierung.zins_herkunft : null, darlehen: r.darlehen, rate_monat: r.rate, ltv_pct: r.ltv, bindung_jahre: bindung,
      nebenkosten: r.nebenkosten },
    miete: { ersparte_miete_monat: r.miete, faktor: r.faktor, quelle: r.quelle, vergleich_qm: k.miete ? k.miete.vergleich_qm : null },
    kaufen_mieten: { jahr: r.jahr, reihe: (r.reihe || []).filter((x, i) => i % 5 === 0 || i === r.reihe.length - 1) },
    urteil: r.urteil || [], gebiet: r.gebiet || null,
    eingaben: { kaufpreis: e.kaufpreis, wohnflaeche: e.wohnflaeche, baujahr: Math.round(e.baujahr), objektart: e.objektart, plz: e.plz, ort: e.ort || null, eigenkapital: e.eigenkapital,
      zustand: zustand.stufe || null, energieklasse: zustand.energieklasse || null, zinsbindung: bindung, mit_einkommen: eingang.netto ? true : false },
    weiter: { werkzeug: 'objekt_gefuehrt', arguments: { nutzung: 'eigen' }, text: 'Als selbst genutztes Objekt anlegen (geführt, mit Rückfrage)' },
    hinweis: 'Haus-Check mit dem Eigennutzer-Kern der App (Haus-Score Preis 35, Zustand 35, Lage 30, Leistbarkeit als eigene Ampel). Nichts gespeichert, '
      + 'das Netto-Einkommen wird nicht gespeichert. Stufe wörtlich übernehmen. Ohne Vergleichsmiete gibt es keine ersparte Miete, das sagt der Kern selbst.' };
}

/* ═══ Text (Markdown) für Clients ohne Ansicht ═══ */
function art(e) {
  if (!e || typeof e !== 'object') return null;
  if (ARTEN[e.art]) return e.art;
  const v = e.vorschau && e.vorschau.ergebnis;
  return v && ARTEN[v.art] ? v.art : null;
}
function _schritteZeile(s) { return (s || []).map((x) => (x.stand === 'fertig' ? '✓ ' : (x.aktuell ? '▶ ' : '○ ')) + (x.kurz || x.titel) + (x.stand === 'app' ? ' (in der App)' : '')).join('  '); }
function _markeZeile(e) { return e && e.marke && e.marke.name ? e.marke.name + ' · Plattform DealPilot\n\n' : ''; }
function startMd(e) {
  const t = [_markeZeile(e) + '## ' + e.titel];
  t.push(tab(['Weg', 'Was', 'Werkzeug'], e.wege.map((w) => [w.titel + (w.stand ? ' (' + w.stand + ')' : ''), w.satz, w.werkzeug])));
  if (e.unterlagen) t.push(e.unterlagen.satz + ' (' + e.unterlagen.werkzeug + ')');
  if (e.fragen && e.fragen.werkzeug) t.push(e.fragen.satz + ' (' + e.fragen.werkzeug + ')');   /* v7600 */
  if (e.konto) t.push('Konto: ' + (e.konto.objekte != null ? e.konto.objekte + ' Objekte, ' : '') + 'Anlegerprofil ' + e.konto.anlegerprofil + ', Bewertung ' + e.konto.bewertungsprofil + (e.konto.detailgrad ? ', Detailgrad ' + e.konto.detailgrad : '') + '.');
  if (e.link) t.push('[DealPilot öffnen](' + e.link + ')');
  return t.join('\n\n');
}
function einrichtungMd(e0) {
  const v = e0.vorschau && e0.vorschau.ergebnis && e0.vorschau.ergebnis.art === 'einrichtung' ? e0.vorschau.ergebnis : null;
  const e = v || e0;
  if (v || e.ansicht === 'rueckfrage') {
    return '## Einrichtung speichern?\n\n' + tab(['Einstellung', 'bisher', 'neu'], (e.zusammenfassung || []).map((z) => [z.wort, z.alt, z.neu]))
      + '\n\n' + (e0.frage || e.bestaetigungsfrage || '') + (e0.naechster_aufruf ? '\n\nNICHTS gespeichert. Erst nach dem Ja des Nutzers genau naechster_aufruf senden.' : '');
  }
  if (e.ansicht === 'gespeichert') return '## Einrichtung gespeichert\n\n' + tab(['Einstellung', 'bisher', 'neu'], (e.zusammenfassung || []).map((z) => [z.wort, z.alt, z.neu])) + '\n\n' + (e.hinweis || '') + (e.link ? '\n\n[Einstellungen öffnen](' + e.link + ')' : '');
  if (e.ansicht === 'unveraendert' || e.ok === false) return '## Einrichtung\n\n' + (e.hinweis || '');
  const t = [_markeZeile(e) + '## DealPilot einrichten', '**Schritte:** ' + _schritteZeile(e.schritte)];
  if (e.abgewiesen) t.push('**Nicht übernommen:**\n' + e.abgewiesen.map((x) => '- ' + x.feld + ' („' + x.gesagt + '“): ' + x.grund).join('\n'));
  const s = e.schritt;
  if (s) {
    t.push('### ' + s.titel + '\n\n' + s.satz);
    if (s.karten) t.push(tab(['Wahl', 'Was', 'Werte'], s.karten.map((k) => [k.titel + (k.gewaehlt ? ' (gewählt)' : '') + ' [' + k.wert + ']', k.satz || '',
      k.werte ? k.werte.map((w) => w.wort + ' ' + w.wert).join(', ') : (k.grenzen ? 'DSCR ' + de(k.grenzen.dscr) + ', LTV ' + k.grenzen.ltv + ' %, EK ' + k.grenzen.ek + ' %' : (k.unter || '') + (k.gesperrt ? ' (' + k.gesperrt + ')' : ''))])));
    if (s.steht_auf) t.push('Steht am Konto auf: ' + s.steht_auf);
    if (s.fragen && s.fragen.length) t.push(tab(['Feld', 'Angabe', 'Einheit bzw. Werte', 'steht auf'], s.fragen.map((q) => [q.feld, q.bezeichnung + (q.nur_bei ? ' (bei Selbst festlegen)' : ''),
      q.erlaubte_werte ? q.erlaubte_werte.map((w) => w.text).join(', ') : q.einheit, q.steht_auf || ''])));
    if (s.verbindungen) t.push(tab(['Verbindung', 'Stand', 'Link'], s.verbindungen.map((x) => [x.name, x.stand, x.link ? '[öffnen](' + x.link + ')' : ''])));
    if (s.in_der_app) t.push(s.in_der_app.text + ': [in der App](' + s.in_der_app.link + ')');
  }
  if (e.zusammenfassung && e.zusammenfassung.length) t.push('### Zusammenfassung\n\n' + tab(['Einstellung', 'bisher', 'neu'], e.zusammenfassung.map((z) => [z.wort, z.alt, z.neu])));
  if (e.bestaetigung_noetig && e.frage) t.push('**Rückfrage zum Speichern:** ' + e.frage);
  return t.join('\n\n');
}
function neuMd(e) {
  const t = [_markeZeile(e) + '## Neues Objekt'];
  e.fragen.forEach((f) => t.push('**' + f.titel + '**\n' + f.karten.map((k) => '- ' + k.titel + ' [' + k.wert + ']: ' + k.satz + (k.gesperrt ? ' (' + k.gesperrt + ')' : '')).join('\n')));
  if (e.weiter) t.push('**Weiter mit** ' + e.weiter.werkzeug + '.');
  if (e.hinweis) t.push(e.hinweis);
  return t.join('\n\n');
}
function qcMd(e) {
  if (e.fertig && e.ok) {
    const QC = deps().qc();
    const kopf = e.bestand ? '**Bestand:** ' + ((e.kurz && e.kurz.urteil && e.kurz.urteil.wort) || 'Halten und optimieren') + '\n\n' : '';
    return _markeZeile(e) + kopf + QC.markdown(Object.assign({}, e, { art: 'quickcheck' }));
  }
  if (e.wahl === 'weg') {   /* v7680 · ohne Ansicht: Wege nummeriert, dann die Stufen */
    return _markeZeile(e) + '## ' + e.titel + '\n\n' + e.wege.map((w, i) => (i + 1) + '. **' + w.titel + '**: ' + w.kurz).join('\n')
      + '\n\n**' + e.marktbericht.frage + '** ' + e.marktbericht.stufen.map((m) => m.titel + ' (' + m.kurz + ')').join(', ') + '.\n\nAntworte mit der Nummer und der Stufe.';
  }
  if (e.ok === false) return '## Quick-Check\n\n' + (e.fragen ? e.fragen.map((f) => '- ' + f).join('\n') + '\n\n' : '') + (e.hinweis || '');
  const s = e.schritt;
  return _markeZeile(e) + '## Quick-Check geführt (' + e.fortschritt.fertig + ' von ' + e.fortschritt.schritte + ')\n\n' + _schritteZeile(e.schritte)
    + (s ? '\n\n### ' + s.titel + '\n\n' + s.felder.map((f) => '- ' + f.frage + ' (' + f.einheit + ')' + (f.alternative ? ', alternativ' : '')).join('\n') : '') + '\n\n' + e.hinweis;
}
function hausMd(e) {
  if (e.ok === false) return '## Haus-Check\n\n' + (e.hinweis || '');
  if (!e.fertig) {
    const s = e.schritt;
    return _markeZeile(e) + '## Haus-Check (' + e.fortschritt.fertig + ' von ' + e.fortschritt.schritte + ')\n\n' + _schritteZeile(e.schritte)
      + (s ? '\n\n### ' + s.titel + '\n\n' + s.felder.map((f) => '- ' + f.frage + ' (' + f.einheit + (f.erlaubte_werte ? ': ' + f.erlaubte_werte.join(', ') : '') + ')').join('\n') : '') + '\n\n' + e.hinweis;
  }
  const h = e.haus, l = e.leistbarkeit, f = e.finanzierung;
  const t = [_markeZeile(e) + '## Haus-Check · ' + (h.stufe ? h.stufe.wort : '') + '\n\n**Haus-Score ' + h.score + '** von 100'];
  t.push(tab(['Teil', 'Punkte', 'Erläuterung'], h.gruppen.map((g) => [g.name, g.punkte == null ? 'entfällt' : g.punkte, g.text || ''])));
  t.push('**Leistbarkeit:** ' + (l.quote_pct == null ? 'ohne Netto-Einkommen nicht gerechnet' : de(l.quote_pct, 0) + ' % vom Netto (' + (l.ampel === 'gruen' ? 'gut tragbar' : l.ampel === 'gelb' ? 'knapp' : 'zu hoch') + ')')
    + ', Wohnkosten ' + eur(l.wohnkosten_monat) + ' im Monat.');
  t.push(tab(['Finanzierung', 'Wert'], [['Zins', de(f.zins_pct) + ' %' + (f.zins_herkunft ? ' (' + f.zins_herkunft + ')' : '')], ['Darlehen', eur(f.darlehen)], ['Rate', eur(f.rate_monat) + ' im Monat'],
    ['Beleihung', de(f.ltv_pct) + ' %'], ['Kaufnebenkosten', f.nebenkosten ? eur(f.nebenkosten.summe) : '']]));
  if (e.miete && e.miete.ersparte_miete_monat) t.push('Ersparte Miete ' + eur(e.miete.ersparte_miete_monat) + ' im Monat (' + e.miete.quelle + ').');
  if (e.urteil.length) t.push('**Kurzurteil**\n' + e.urteil.map((x) => '- ' + x).join('\n'));
  return t.join('\n\n');
}
function markdown(e) {
  const a = art(e);
  if (a === 'start') return startMd(e);
  if (a === 'einrichtung') return einrichtungMd(e);
  if (a === 'neu') return neuMd(e);
  if (a === 'qc_gefuehrt') return qcMd(e);
  if (a === 'hauscheck') return hausMd(e);
  if (a === 'fragen') return FA.markdown(e);   /* v7600 */
  return (e && e.hinweis) || '';
}

/* ═══ Werkzeuge ═══ */
const QC_PARAM = () => { const p = JSON.parse(JSON.stringify(require('./quickcheck').PARAMETER)); p.properties.bestand = { type: 'boolean', description: 'true: das Objekt ist schon im Bestand (Urteil Halten und optimieren, kein Zielkaufpreis)' };
  p.properties.schritt = { type: 'string', maxLength: 20, description: 'einen bestimmten Schritt zeigen (kaufpreis, miete, flaeche, lage, hausgeld, umlage)' };
  p.properties.weg = { type: 'string', enum: ['formular'], description: 'formular: gleich die Zahlen abfragen. Ohne weg und ohne Angaben fragt der Quick-Check zuerst, woher die Zahlen kommen (hochladen, Exposé-Text, ImmoMetrica, selbst) und ob danach ein Marktbericht gewünscht ist (v7680)' }; return p; };
const ANTWORTEN = { type: 'object', description: 'Feld zu Antwort, ALLE bisherigen: name, firma, rolle, anschrift_strasse, anschrift_plz, anschrift_ort, telefon, email, webseite (Stammdaten für PDFs, freiwillig), '
  + 'detailgrad (1 Einsteiger, 2 Fortgeschritten, 3 Experte), anlegerprofil (dp, vor, ren, eigen), plz_wohnort, zins_modus (markt, eigen), zins_override, '
  + 'zinsbindung_default (5, 10, 15, 20), zins_margin (premium, standard, schwach, voll), tilgung_default, ek_quote_default, max_ltv, mietausfall_pct, min_dscr, '
  + 'veranlagung (einzel, splitting), kirchensteuer (0, 8, 9), grenzsteuersatz, bewertungsprofil (balanced, conservative, optimistic, lage, cashflow, sicherheit)' };
const WERKZEUGE = [
  { name: 'dealpilot_start', stufe: 'lesen', fn: dealpilot_start, titel: 'DealPilot starten',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Der Einstieg wie der Start der App („Womit willst du starten?“): drei Wege als Wahlkarten, DealPilot einrichten, Neues Objekt '
      + '(Vermieten oder Selbst nutzen) und Quick-Check, dazu der Stand des Kontos und der Weg zu den fertigen Fragen (fragen_auswahl). Speichert nichts. Wann nehmen: „starte DealPilot“, „was kann ich machen“, '
      + 'erster Kontakt, „hilf mir loszulegen“. Wann nicht: der Nutzer nennt schon ein Objekt oder Zahlen (dann gleich quickcheck_gefuehrt bzw. objekt_gefuehrt).',
    parameter: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'einrichtung_gefuehrt', stufe: 'lesen', fn: einrichtung_gefuehrt, titel: 'DealPilot einrichten (geführt)',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Die Schritte des Einrichtungsfensters der App: Aussehen und Rundgang (nur in der App, Link), Deine Daten (Name, Firma, Anschrift für PDFs, Wohnort für die Grunderwerbsteuer), Anlegerprofil '
      + '(Ausgewogen, Vorsichtig, Renditeorientiert mit ihren Werten, oder selbst festlegen: Zins, Zinsbindung, Zinsstufe, Tilgung, Eigenkapital, LTV, Mietausfall, '
      + 'Mindest-DSCR), Steuer (Veranlagung, Kirchensteuer, Grenzsteuersatz), Bewertungsprofil des Deal Score, Detailgrad (Einsteiger, Fortgeschritten, Experte, gilt am Konto '
      + 'und deckelt die Marktbericht-Stufe), Verbindungen nur als Stand mit Link. '
      + 'Schreibt selbst nie: am Ende kommt EINE Rückfrage von einrichtung_speichern mit alt und neu. Wann nehmen: „richte DealPilot ein“, „Anlegerprofil festlegen“, '
      + '„mit welchen Werten rechnest du?“, „stell mich auf Experte“, „welche Stufe habe ich?“. Wann nicht: Vorgaben für Flow und Hub (vorgaben_setzen), Zugangsdaten (nie im Chat).',
    parameter: { type: 'object', properties: { antworten: ANTWORTEN,
      ueberspringen: { type: 'array', items: { type: 'string', maxLength: 20 }, maxItems: 10, description: 'Schritte, die der Nutzer auslässt (daten, anlegerprofil, steuer, bewertung, detailgrad, verbindungen)' },
      schritt: { type: 'string', maxLength: 20, description: 'einen bestimmten Schritt zeigen' },
      verbindungen_gesehen: { type: 'boolean', description: 'true, wenn der Nutzer den Schritt Verbindungen gesehen hat' },
      jetzt_speichern: { type: 'boolean', description: 'schon vor dem letzten Schritt die Rückfrage zum Speichern holen' } }, additionalProperties: false } },
  { name: 'einrichtung_speichern', stufe: 'schreiben', fn: einrichtung_speichern, titel: 'Einrichtung speichern',
    beschreibung: 'Speichert die Antworten der geführten Einrichtung am Konto (Investmentprofil, Anlegerprofil, Bewertungsprofil, Detailgrad, Stammdaten, dieselben Speicher wie die App). '
      + 'Ohne Bestätigung nur die Rückfrage mit alt und neu. Wann nehmen: nur mit naechster_aufruf aus einrichtung_gefuehrt nach dem Ja des Nutzers. '
      + 'Wann nicht: um Werte nur anzuzeigen (einrichtung_gefuehrt).',
    parameter: { type: 'object', properties: { antworten: ANTWORTEN }, required: ['antworten'], additionalProperties: false } },
  { name: 'objekt_neu', stufe: 'lesen', fn: objekt_neu, titel: 'Neues Objekt: Vermieten oder Selbst nutzen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Wie das Fenster „Was hast du vor?“ der App: zuerst Vermieten oder Selbst nutzen (nur mit Freigabe), dann Quick-Check bzw. Haus-Check oder komplettes '
      + 'Objekt. Liefert das nächste Werkzeug (quickcheck_gefuehrt, haus_check oder objekt_gefuehrt mit nutzung). Speichert nichts. Wann nehmen: „neues Objekt anlegen“, '
      + '„ich habe ein Haus gefunden“. Wann nicht: der Nutzer hat schon gesagt, was er will (dann gleich das Werkzeug).',
    parameter: { type: 'object', properties: {
      nutzung: { type: 'string', enum: ['vermieten', 'eigen'], description: 'vermieten oder eigen (selbst nutzen)' },
      ziel: { type: 'string', enum: ['quickcheck', 'hauscheck', 'objekt'], description: 'quickcheck (Vermieten), hauscheck (Selbst nutzen) oder objekt (komplett anlegen)' } }, additionalProperties: false } },
  { name: 'quickcheck_gefuehrt', stufe: 'lesen', fn: quickcheck_gefuehrt, titel: 'Quick-Check geführt',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Quick-Check Schritt für Schritt: ohne Angaben fragt er zuerst, woher die Zahlen kommen (Exposé oder Unterlagen hochladen, Exposé-Text, Angebot aus ImmoMetrica, selbst eingeben) und welche Stufe des Marktberichts danach gewünscht ist. Dann fragt er die sechs Pflichtangaben des Quick-Checks nacheinander (Kaufpreis, Nettokaltmiete, Wohnfläche, PLZ und Ort, '
      + 'Hausgeld, nicht umlagefähiger Anteil) oder nimmt alle auf einmal, rechnet dann mit demselben Kern wie quickcheck_auswertung und zeigt Score-Dial mit Stufe, '
      + 'Ampeln, Zielkaufpreis bzw. im Bestand Halten und optimieren. Speichert nichts, anlegen über quickcheck_uebernehmen (Rückfrage). Wann nehmen: „mach einen '
      + 'Quick-Check mit mir“, „frag mich die Zahlen ab“. Wann nicht: alle Angaben und Annahmen liegen schon vor und der Nutzer will die ganze Auswertung (quickcheck_auswertung).',
    get parameter() { return QC_PARAM(); } },
  { name: 'haus_check', stufe: 'lesen', fn: haus_check, titel: 'Haus-Check für Selbstnutzer',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Selbst nutzen: Haus-Score (Preis, Zustand, Lage) und Leistbarkeit mit dem Eigennutzer-Kern der App, geführt in sechs Schritten (Kaufpreis, Wohnfläche, '
      + 'Baujahr, Hausart EFH ZFH DHH RH ETW, PLZ und Ort, Eigenkapital), Netto-Einkommen freiwillig und nie gespeichert. Nur mit Freigabe des Eigennutzer-Modus. '
      + 'Speichert nichts. Wann nehmen: „wir wollen selbst einziehen“, „können wir uns das Haus leisten?“. Wann nicht: Kapitalanlage (quickcheck_gefuehrt), Mehrfamilienhaus.',
    parameter: { type: 'object', properties: {
      kaufpreis: { type: 'number', description: 'Kaufpreis in Euro' }, wohnflaeche: { type: 'number', description: 'Wohnfläche in m²' }, baujahr: { type: 'integer', description: 'Baujahr' },
      objektart: { type: 'string', enum: HC_ARTEN.concat(['MFH']), description: 'EFH, ZFH, DHH, RH oder ETW (MFH bekommt den Hinweis auf Vermieten)' }, plz: { type: 'string', description: 'Postleitzahl' }, ort: { type: 'string', description: 'Ort' },
      eigenkapital: { type: 'number', description: 'Eigenkapital in Euro' }, netto_einkommen: { type: 'number', description: 'Netto-Einkommen des Haushalts im Monat (freiwillig, wird nicht gespeichert)' },
      zustand: { type: 'string', enum: HC_ZUSTAND, description: 'Modernisierung: unsaniert, teilweise, ueberwiegend, kernsaniert' },
      energieklasse: { type: 'string', maxLength: 3, description: 'Energieklasse A+ bis H' }, zinsbindung: { type: 'integer', enum: [5, 10, 15, 20], description: 'Zinsbindung in Jahren (Vorgabe 10)' },
      tilgung: { type: 'number', description: 'anfängliche Tilgung in Prozent (Vorgabe des Kerns 2)' }, zins: { type: 'number', description: 'eigener Zins in Prozent (sonst Marktzins)' },
      schritt: { type: 'string', maxLength: 20, description: 'einen bestimmten Schritt zeigen' } }, additionalProperties: false } },
  FA.WERKZEUG   /* v7600 · Fragen zur Auswahl */
];

/** EINE Zeile in mcpWerkzeuge.js */
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { VERSION, UI_URI, UI_MIME, RESSOURCE, WERKZEUGE, WERKZEUGE_MIT_ANSICHT, ARTEN, uiHtml, art, markdown, registrieren, _setzeDeps,
  dealpilot_start, einrichtung_gefuehrt, einrichtung_speichern, objekt_neu, quickcheck_gefuehrt, haus_check, pruefeAntworten, plan, schreiben,
  SCHRITTE, QC_SCHRITTE, HC_SCHRITTE, anlegerprofile, bewertungsprofile, _hausDaten };
