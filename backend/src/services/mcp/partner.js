'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/partner.js — v6520 · DealPilot für Claude: das Partner-Cockpit im Connector
 *
 * Marcel 07.12.2026: „Du darfst das Partner-Cockpit auch im MCP abbilden, auch alles, was Sinn macht, visuell.“
 *
 * Was die App kann (frontend/js/partner-kunden.js, routes/partnerKunden.js, routes/resellerPortal.js) und was davon hier ist:
 *   partner_cockpit            (lesen, Ansicht)  Reiter Übersicht: Plätze (gekauft, belegt, frei, reserviert), Kunden verbunden, neue
 *                                                Kundenstände, Anmerkungen (Entwurf, offen beim Kunden, Rückfrage des Kunden), offene
 *                                                Aufgaben, ungelesene Meldungen, wartende Anfragen, laufende Übergaben, „Was ansteht“.
 *                                                Dazu Kunden als Karten (Reiter Kunden & Plätze) mit den Objekten je Kunde und Score-Ring.
 *   partner_kunde              (lesen, Ansicht)  EIN Kunde: Zugang, Platz, Stufe, Freigabe (dauerhaft, einmalig, Bereiche), seine
 *                                                gesendeten Stände mit Kennzahlen, Score und Anmerkungen, Aufgaben, Übergaben an ihn.
 *   partner_anmerkung_schreiben (schreiben)      Anmerkung als Entwurf an einem Kundenstand (partnerAnmerkungen.anlegen, derselbe Weg
 *                                                wie POST /partner/kundenstaende/:id/anmerkungen). Der Kunde sieht sie erst nach der Rückmeldung.
 *   partner_rueckmeldung_senden (schreiben)      „Zurück an Kunden“: alle Entwürfe eines Stands als EINE Aufgabe an genau diesen Kunden,
 *                                                E-Mail nach dem Schalter des Kunden (partnerAnmerkungen.zurueckgeben).
 *   partner_objekt_uebergeben  (schreiben)       Eigenes Objekt per E-Mail an einen Kunden übergeben (objektUebergabe.anlegen, derselbe Weg
 *                                                wie POST /reseller/uebergaben), Kundenplatz mitschicken wie in der App. Der Link geht nur
 *                                                in die Mail, nie an Claude.
 *   v6560: Einladen, Einladungen, Plätze, Marke (lesen), Aufgaben, Meldungen und Übergabe widerrufen stehen in services/mcp/partnerPortal.js.
 *   NICHT hier (bleibt in DealPilot): Plätze kaufen oder entziehen, Kunden entfernen oder trennen, Stufe und Rechte, Marke ändern,
 *   Team, Abrechnung, Kundenstand übernehmen. Das sind Geld-, Vertrags- oder Kontoentscheidungen.
 *
 * RECHTE (wie routes/partnerKunden.js und partnerTeam.zugang): nur ein Konto mit Partner-Plan (Plan-Merkmal reseller) oder ein Berater
 * im Team eines solchen Partners. Sonst stehen die Werkzeuge nicht in tools/list (mcpRpc, mcpKanal) und jeder Aufruf wird abgewiesen.
 * Gelesen wird immer der EIGENE Partner (resellerService.getResellerForUser), jeder Kunde wird in der eigenen Kundenliste gesucht:
 * ein fremder Kunde, Stand oder ein fremdes Objekt ist „nicht gefunden“ (404). Schreiben am Kunden prüft wie die App die Rolle
 * (Berater nur eigene Kunden, partnerTeam.pruefeKunde). Lesen ohne Partnerzeile legt keine an, erst das Übergeben (wie die App).
 *
 * DATENSCHUTZ: Kundennamen, E-Mail-Adressen und Kundennummern gehen NIE an den Chat. Jeder Kunde heißt „Kunde 1“, „Kunde 2“ … in
 * fester Reihenfolge (Datum der Verbindung, dann Kennung), angesprochen wird er mit kunden_id oder kunde_nr. Die Objekte der Kunden
 * stehen als Objektart, PLZ und Ort, ohne Straße. Freitexte (Anmerkungen, Antworten, Aufgaben) laufen durch einen Ersatz der bekannten
 * Kundennamen und danach durch die Pseudonymisierung (mcpSchwaerzen). Die echten Namen zeigt nur DealPilot (Link zu=partner).
 *
 * Ansicht ui://dealpilot/partner-v6520.html (ui/partner.html, Kopf und Logo aus ansichtStil.js, nur das DealPilot-Logo wie in allen
 * Ansichten. Die Partnermarke steht als Name im Kopf. In der App sieht der Partner seine Marke, sobald Whitelabel an ist,
 * routes/resellerInvite.js /my-branding rolle partner). Kundentext ohne Gedankenstrich und Semikolon, keine Produktpreise.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/partner-v7430.html';   /* v7430 · Score-Kreis in Hex statt var() im SVG-Attribut */   /* v6560 · neue Ansicht mit Portal-Teilen (Einladungen, Plätze, Marke, Aufgaben, Meldungen) */
const PP = require('./partnerPortal');   /* v6560 · Partner-Portal im Connector (services/mcp/partnerPortal.js), lädt partner.js nur verzögert */
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'partner.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-partner', title: 'DealPilot Partner-Cockpit', mimeType: UI_MIME,
  description: 'Partner-Cockpit mit Kunden, Plätzen, Kundenständen, Anmerkungen, Aufgaben und Übergaben im DealPilot-Design (MCP App). Kunden nur als Platzhalter.' };
const WERKZEUGE_MIT_ANSICHT = ['partner_cockpit', 'partner_kunde'].concat(PP.WERKZEUGE_MIT_ANSICHT);   /* v6560 */
const ARTEN = Object.assign({ partner_cockpit: true, partner_kunde: true, partner_aktion: true }, PP.ARTEN);   /* v6560 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

/* ── Abhängigkeiten (im Prüfer ersetzbar) ── */
const q = (sql, p) => require('../../db/pool').query(sql, p);
const STANDARD = {
  plan: (uid) => require('../subscriptionService').getEffectivePlan(uid),
  beraterInhaber: async (uid) => {
    const r = await q(`SELECT r.owner_user_id FROM reseller_members m JOIN resellers r ON r.id = m.reseller_id
       WHERE m.user_id = $1 AND m.role = 'berater' AND r.owner_user_id IS NOT NULL AND r.owner_user_id <> $1 LIMIT 1`, [uid]);
    return r.rows[0] ? r.rows[0].owner_user_id : null;
  },
  reseller: (uid) => require('../resellerService').getResellerForUser(uid),
  resellerAnlegen: (uid) => require('../resellerService').ensureReseller(uid, {}),
  rolle: (rs, uid) => require('../partnerTeam').rolle(rs, uid),
  cockpit: (rs, uid) => require('../partnerKunden').cockpit(rs, uid),
  kundenstaende: (rs, uid) => require('../partnerKunden').kundenstaende(rs, uid),
  aufgaben: (rs) => require('../partnerKunden').aufgabenListe(rs),
  zuordnungen: (rs, uid) => require('../partnerKunden').zuordnungen(rs, uid),
  uebergaben: (rsId) => require('../objektUebergabe').liste(rsId),
  anmerkungen: (rs, shareId) => require('../partnerAnmerkungen').liste(rs, shareId),
  anmerkungAnlegen: (rs, uid, shareId, b) => require('../partnerAnmerkungen').anlegen(rs, uid, shareId, b),
  zurueckgeben: (rs, uid, shareId, b, opt) => require('../partnerAnmerkungen').zurueckgeben(rs, uid, shareId, b, opt),
  vorpruefung: (rsId, email) => require('../objektUebergabe').vorpruefung(rsId, email),
  uebergabeAnlegen: (o) => require('../objektUebergabe').anlegen(o),
  eigenesObjekt: async (uid, id) => {
    const r = await q('SELECT id, seq_no, data FROM objects WHERE id = $1 AND user_id = $2 AND kunden_freigabe_id IS NULL', [id, uid]);
    if (!r.rowCount) return null;
    let d = r.rows[0].data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = {}; } }
    return { id: r.rows[0].id, seq_no: r.rows[0].seq_no, data: d || {} };
  },
  kundeEmail: async (rsId, clientId) => {
    const r = await q('SELECT u.email FROM reseller_clients c JOIN users u ON u.id = c.user_id WHERE c.id = $1 AND c.reseller_id = $2', [clientId, rsId]);
    return r.rows[0] ? r.rows[0].email : null;
  },
  link: (ctx, w) => require('./integrationen').appLink(ctx, w),
  basis: (ctx) => process.env.FRONTEND_BASE_URL || process.env.APP_URL || process.env.FRONTEND_URL || ctx.basis || ''
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

/* ── Texte ── */
const TEXT_GESPERRT = 'Das Partner-Cockpit gibt es nur für Konten mit dem Paket Partner oder für Berater im Team eines Partners. '
  + 'Dein Konto ist gerade keins davon, deshalb wurde nichts gelesen und nichts ausgeführt. Welche Pakete es gibt, zeigt pakete_und_preise.';
const NICHT_GEFUNDEN = 'Diesen Kunden gibt es in deinem Partner-Cockpit nicht. Nimm kunden_id oder kunde_nr aus partner_cockpit.';
const STAND_NICHT_GEFUNDEN = 'Diesen Kundenstand gibt es in deinem Partner-Cockpit nicht. Nimm stand_id aus partner_kunde.';
const HINWEIS_PLATZHALTER = 'Kunden heißen hier Kunde 1, Kunde 2 und so weiter. Die echten Namen zeigt nur DealPilot. Nenne nie einen Namen, '
  + 'den du nicht vom Nutzer hast, und frag nicht danach. Zum Weiterarbeiten kunden_id oder kunde_nr nehmen.';
const FREIGABE_TEXT = { dauer: 'dauerhaft freigegeben', einmal: 'einmal freigegeben', keine: 'nur senden, keine Anforderung', widerrufen: 'Freigabe widerrufen',
  verbraucht: 'einmalige Freigabe genutzt', ohne: 'noch keine Freigabe' };
const BEREICH_TEXT = { objekt: 'Objekt', steuer: 'Steuer', steuerdaten: 'Steuerdaten', finanzierung: 'Finanzierung', unterlagen: 'Unterlagen', marktbericht: 'Marktbericht' };
const ART_TEXT = { hinweis: 'Hinweis', pruefen: 'Bitte prüfen', nachreichen: 'Bitte nachreichen' };
const AUFGABE_ART = { steuerjahr: 'Steuerjahr anfordern', bestand_senden: 'Bestand senden', frei: 'Aufgabe', rueckmeldung: 'Rückmeldung zu Anmerkungen' };
const AUFGABE_STATUS = { offen: 'offen', gesehen: 'gesehen', in_arbeit: 'in Arbeit', erledigt: 'erledigt', abgelehnt: 'abgelehnt', widerrufen: 'zurückgezogen' };
const UEBERGABE_STATUS = { gesendet: 'gesendet', geoeffnet: 'geöffnet', uebernommen: 'übernommen', widerrufen: 'widerrufen', abgelaufen: 'abgelaufen' };
const OBJEKTART = { ETW: 'Eigentumswohnung', EFH: 'Einfamilienhaus', ZFH: 'Zweifamilienhaus', MFH: 'Mehrfamilienhaus', DHH: 'Doppelhaushälfte', RH: 'Reihenhaus', WGH: 'Wohn- und Geschäftshaus' };

/* ── Bausteine ── */
function zahl(v) { if (v == null || v === '') return null; const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; }
function iso(d) { if (!d) return null; const x = new Date(d); return isNaN(x) ? null : x.toISOString(); }
function datumDe(d) { const s = iso(d); return s ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : ''; }
function stufeZu(score) {
  if (score == null) return null;
  try { const s = require('../rechenkerne').stufe(score); return { wort: s.wort, versal: s.versal, farbe: s.farbe }; } catch (e) { return null; }
}
function sauberText(t) { return String(t == null ? '' : t).replace(/\s+[–—]\s+/g, ', ').replace(/[–—]/g, '-').replace(/;/g, ','); }

/** Zugang: Partner-Plan oder Berater eines Partners mit Partner-Plan (dieselbe Regel wie partnerTeam.zugang). → 'plan' | 'berater' | null */
async function zugang(userId, plan) {
  try {
    const p = plan !== undefined ? plan : await D.plan(userId);
    if (p && p.plan_features && p.plan_features.reseller === true) return 'plan';
  } catch (e) { /* weiter mit Berater */ }
  try {
    const inhaber = await D.beraterInhaber(userId);
    if (inhaber) { const p2 = await D.plan(inhaber); if (p2 && p2.plan_features && p2.plan_features.reseller === true) return 'berater'; }
  } catch (e) { /* kein Zugang */ }
  return null;
}
const NAMEN = ['partner_cockpit', 'partner_kunde', 'partner_anmerkung_schreiben', 'partner_rueckmeldung_senden', 'partner_objekt_uebergeben'];
function istPartnerWerkzeug(name) { return NAMEN.indexOf(String(name || '')) >= 0 || PP.NAMEN.indexOf(String(name || '')) >= 0; }   /* v6560 · auch die Portal-Werkzeuge */
/** tools/list: Partner-Werkzeuge nur mit Zugang (Liste wird nicht verändert, Kopie zurück). */
async function filtern(liste, userId, plan) {
  if (!(liste || []).some((w) => istPartnerWerkzeug(w.name))) return liste;
  const z = await zugang(userId, plan);
  return z ? liste : liste.filter((w) => !istPartnerWerkzeug(w.name));
}
function gesperrt() { return { ok: false, nicht_ausgefuehrt: true, gesperrt: 'partner', art: 'partner_aktion', hinweis: TEXT_GESPERRT }; }

async function kontext(ctx, anlegen) {
  const z = await zugang(ctx.userId);
  if (!z) return null;
  let rs = await D.reseller(ctx.userId);
  if (!rs && anlegen && z === 'plan') rs = await D.resellerAnlegen(ctx.userId);
  const rolle = rs ? await D.rolle(rs, ctx.userId) : (z === 'plan' ? 'owner' : null);
  return { rs: rs || null, rolle: rolle, zugang: z };
}

/* ── Kunden als Platzhalter ── */
function nummerieren(kunden) {
  const l = (kunden || []).slice().sort((a, b) => (String(iso(a.created_at) || '') < String(iso(b.created_at) || '') ? -1 : String(iso(a.created_at) || '') > String(iso(b.created_at) || '') ? 1 : String(a.id) < String(b.id) ? -1 : 1));
  const je = {};
  l.forEach((k, i) => { je[k.id] = { nr: i + 1, bezeichnung: 'Kunde ' + (i + 1) }; });
  return { liste: l, je: je };
}
/** Bekannte Klartexte (Name, Teile ab 4 Buchstaben, E-Mail, Kundennummer) je Kunde → Ersatz „Kunde n“. Längste zuerst. */
function ersatzListe(kunden, je) {
  const e = [];
  (kunden || []).forEach((k) => {
    const lab = je[k.id] ? je[k.id].bezeichnung : 'Kunde';
    const n = String(k.display_name || '').trim();
    if (n) { e.push([n, lab]); n.split(/[\s,.]+/).filter((t) => t.length >= 4 && /^[A-ZÄÖÜ]/.test(t)).forEach((t) => e.push([t, lab])); }
    if (k.email) e.push([String(k.email), lab]);
    if (k.kundennummer) e.push([String(k.kundennummer), lab]);
  });
  return e.sort((a, b) => b[0].length - a[0].length);
}
function strassenErsatz(staende) {
  const e = [];
  (staende || []).forEach((s) => {
    const str = String(s.str || '').trim();
    if (str.length < 3) return;
    const voll = [str, String(s.hnr || '').trim()].filter(Boolean).join(' ');
    if (voll !== str) e.push([voll, 'die Anschrift']);
    e.push([str, 'die Anschrift']);
  });
  return e;
}
function ohneNamen(text, ersatz) {
  if (text == null) return text;
  let t = String(text);
  (ersatz || []).forEach(([klar, lab]) => {
    const rx = new RegExp('(^|[^0-9A-Za-zÄÖÜäöüß@._-])' + klar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^0-9A-Za-zÄÖÜäöüß])', 'gi');
    t = t.replace(rx, (m, vor) => vor + lab);
  });
  return t.replace(/\b(?:Frau|Herrn?)\s+(Kunde \d+)/g, '$1');
}
function objektTitel(o) {
  const art = o.objart ? String(o.objart).toUpperCase() : null;
  const ort = [o.plz, o.ort].filter(Boolean).join(' ').trim();
  return [art ? (OBJEKTART[art] || art) : 'Objekt', ort].filter(Boolean).join(', ');
}
function standKarte(s, ersatz) {
  const score = zahl(s.score);
  const cf = zahl(s.cf_ns);
  return {
    stand_id: s.share_id, titel: objektTitel(s), objektart: s.objart || null, plz: s.plz || null, ort: s.ort || null,
    stand_nr: s.stand_nr || 1, stand_am: iso(s.stand_am), neu: !s.gelesen_am, bestand: !!s.ueber_bestand, gewonnen: !!s.deal_won,
    score: score != null ? Math.round(score) : null, stufe: stufeZu(score),
    kaufpreis: zahl(s.kaufpreis), bruttorendite_pct: zahl(s.bmy), dscr: zahl(s.dscr), cashflow_monat: cf != null ? Math.round(cf / 12) : null,
    anmerkungen: { entwurf: s.anm_entwurf || 0, offen: s.anm_offen || 0, rueckfrage: s.anm_rueckfrage || 0, erledigt: s.anm_erledigt || 0 },
    uebernommen: !!s.uebernommen_id, mit_steuerprofil: !!s.mit_steuerprofil
  };
}
function freigabeKarte(f) {
  f = f || {};
  const b = f.bereiche || {};
  return { zustand: f.zustand || 'ohne', text: FREIGABE_TEXT[f.zustand] || FREIGABE_TEXT.ohne,
    bereiche: Object.keys(BEREICH_TEXT).filter((k) => b[k] === true).map((k) => BEREICH_TEXT[k]) };
}

/** Alles, was Cockpit und Kundenansicht brauchen, EINMAL gelesen. */
async function lesen(ctx, k) {
  const rs = k.rs;
  const c = await D.cockpit(rs, ctx.userId);
  const kunden = (c && c.kunden) || [];
  const nm = nummerieren(kunden);
  const [staende, aufgaben, uebergaben, zuordnungen] = await Promise.all([
    D.kundenstaende(rs, ctx.userId).catch(() => []), D.aufgaben(rs).catch(() => []), D.uebergaben(rs.id).catch(() => []), D.zuordnungen(rs, ctx.userId).catch(() => [])]);
  /* v6520 · Straßen der Kundenobjekte auch in Freitexten (z. B. Vorschlag einer Anmerkung am Feld Straße, gemessen auf Staging) */
  const ersatz = ersatzListe(kunden, nm.je).concat(strassenErsatz(staende)).sort((a, b) => b[0].length - a[0].length);
  return { c: c || {}, kunden: nm.liste, je: nm.je, ersatz: ersatz, staende: staende || [], aufgaben: aufgaben || [], uebergaben: uebergaben || [], zuordnungen: zuordnungen || [] };
}
function aufgabenJeKunde(aufgaben, clientId) {
  const aus = [];
  (aufgaben || []).forEach((a) => {
    const kk = (a.kunden || []).find((x) => x.client_id === clientId);
    if (!kk) return;
    aus.push({ a: a, kk: kk });
  });
  return aus;
}
function offenAufgabe(x) { return x.a.status !== 'abgeschlossen' && ['erledigt', 'abgelehnt', 'widerrufen'].indexOf(x.kk.status) < 0; }
function uebergabeAn(u, kunden, je) {
  const k = (kunden || []).find((x) => x.email && u.email && String(x.email).toLowerCase() === String(u.email).toLowerCase());
  return k ? { kunden_id: k.id, kunde_nr: je[k.id].nr, bezeichnung: je[k.id].bezeichnung } : null;
}
function uebergabeKarte(u, an) {
  const score = zahl(u.score);
  return { uebergabe_id: u.id, objekt_id: u.object_id, titel: u.adresse || 'Objekt', objektnummer: u.seq_no || null,
    ziel: an ? an.bezeichnung : 'neue Adresse', kunde_nr: an ? an.kunde_nr : null,
    status: u.status, status_text: UEBERGABE_STATUS[u.status] || u.status, am: iso(u.created_at), gueltig_bis: iso(u.expires_at),
    platz_reserviert: !!u.platz_reserviert, score: score != null ? Math.round(score) : null, stufe: stufeZu(score) };
}

/* ── partner_cockpit ── */
async function partner_cockpit(ctx) {
  const k = await kontext(ctx, false);
  if (!k) return gesperrt();
  const link = D.link(ctx, { zu: 'partner', tab: 'uebersicht' });
  if (!k.rs) {
    return { ok: true, art: 'partner_cockpit', leer: true, partner: { marke_name: null, rolle: k.rolle === 'berater' ? 'Berater' : 'Inhaber' },
      kennzahlen: { kunden_verbunden: 0, kunden_gesamt: 0, plaetze: { gekauft: 0, belegt: 0, frei: 0, reserviert: 0 } }, kunden: [], uebergaben: [],
      ansteht: [{ text: 'Noch keine Kunden. Lade deinen ersten Kunden in DealPilot ein (Partner-Cockpit, Reiter Einladen).', link: D.link(ctx, { zu: 'partner', tab: 'einladen' }) }],
      link: link, hinweis: 'Das Partner-Cockpit ist noch leer. Kunden lädt der Partner in DealPilot ein.' };
  }
  const L = await lesen(ctx, k);
  const c = L.c, p = c.pool || {};
  const verbunden = L.kunden.filter((x) => !x.getrennt_am);
  const staendeJe = {};
  L.staende.forEach((s) => { (staendeJe[s.client_id] = staendeJe[s.client_id] || []).push(s); });
  const sum = (f) => L.staende.reduce((a, s) => a + (s[f] || 0), 0);
  const neu = L.staende.filter((s) => !s.gelesen_am).length;
  const aufgabenOffen = L.aufgaben.filter((a) => a.status !== 'abgeschlossen' && (a.kunden || []).some((kk) => ['erledigt', 'abgelehnt', 'widerrufen'].indexOf(kk.status) < 0)).length;
  const laufend = L.uebergaben.filter((u) => u.status === 'gesendet' || u.status === 'geoeffnet');
  const ohnePlatz = verbunden.filter((x) => x.platz_art === 'platz' && !x.hat_platz && !x.entzug_frist_bis).length;
  const zugeordnet = {}; L.zuordnungen.forEach((z) => { zugeordnet[z.client_id] = (zugeordnet[z.client_id] || 0) + 1; });

  const kunden = L.kunden.map((x) => {
    const st = (staendeJe[x.id] || []).map((s) => standKarte(s, L.ersatz));
    const auf = aufgabenJeKunde(L.aufgaben, x.id).filter(offenAufgabe).length;
    const scores = st.map((s) => s.score).filter((s) => s != null);
    return { kunden_id: x.id, kunde_nr: L.je[x.id].nr, bezeichnung: L.je[x.id].bezeichnung,
      zugang: x.platz_art === 'eigen' ? 'eigener Plan' : 'Partnerplatz', platz: !!x.hat_platz, verbunden: !x.getrennt_am,
      getrennt_am: iso(x.getrennt_am), entzug_frist_bis: iso(x.entzug_frist_bis), stufe_text: x.stufe_text || null,
      freigabe: freigabeKarte(x.freigabe), betreut_von_mir: x.darf !== false, verbunden_am: iso(x.verbunden_am || x.created_at),
      objekte: st.slice(0, 8), objekte_anzahl: st.length, eigene_objekte_zugeordnet: zugeordnet[x.id] || x.objekte_zugeordnet || 0,
      bester_score: scores.length ? Math.max.apply(null, scores) : null,
      neu: st.filter((s) => s.neu).length, rueckfragen: st.reduce((a, s) => a + s.anmerkungen.rueckfrage, 0),
      entwuerfe: st.reduce((a, s) => a + s.anmerkungen.entwurf, 0), aufgaben_offen: auf, letzte_sendung: iso(x.letzte_sendung) };
  });

  const ansteht = [];
  const wartet = (c.anfragen || []).length + (c.einladungen || []).length;
  if (wartet) ansteht.push({ text: wartet + (wartet === 1 ? ' Anfrage wartet' : ' Anfragen warten') + ' auf die Bestätigung des Kunden.', link: D.link(ctx, { zu: 'partner', tab: 'kunden' }), werkzeug: 'partner_einladungen', argumente: {} });   /* v6560 · Ansicht Einladungen, link bleibt für Clients ohne Ansicht */
  kunden.filter((x) => x.neu).forEach((x) => ansteht.push({ text: x.bezeichnung + ': ' + x.neu + (x.neu === 1 ? ' neuer Stand' : ' neue Stände') + '.', werkzeug: 'partner_kunde', argumente: { kunden_id: x.kunden_id } }));
  kunden.filter((x) => x.rueckfragen).forEach((x) => ansteht.push({ text: x.bezeichnung + ' hat ' + x.rueckfragen + (x.rueckfragen === 1 ? ' Anmerkung beantwortet oder nachgefragt.' : ' Anmerkungen beantwortet oder nachgefragt.'), werkzeug: 'partner_kunde', argumente: { kunden_id: x.kunden_id } }));
  kunden.filter((x) => x.entwuerfe).forEach((x) => ansteht.push({ text: x.entwuerfe + (x.entwuerfe === 1 ? ' Anmerkung an ' : ' Anmerkungen an ') + x.bezeichnung + ' noch nicht zurückgegeben.', werkzeug: 'partner_kunde', argumente: { kunden_id: x.kunden_id } }));
  if (ohnePlatz) ansteht.push({ text: ohnePlatz + (ohnePlatz === 1 ? ' Kunde wartet' : ' Kunden warten') + ' auf einen Platz' + ((p.frei || 0) ? '.' : ', es ist keiner frei.'), link: D.link(ctx, { zu: 'partner', tab: (p.frei || 0) ? 'kunden' : 'verwaltung' }), werkzeug: 'partner_plaetze', argumente: {} });   /* v6560 */
  if (c.meldungen_ungelesen) ansteht.push({ text: c.meldungen_ungelesen + (c.meldungen_ungelesen === 1 ? ' ungelesene Meldung.' : ' ungelesene Meldungen.'), link: D.link(ctx, { zu: 'partner', tab: 'meldungen' }) });
  if (!verbunden.length && !wartet) ansteht.push({ text: 'Noch keine Kunden. Lade deinen ersten Kunden in DealPilot ein.', link: D.link(ctx, { zu: 'partner', tab: 'einladen' }) });

  const belegt = (p.zugewiesen || 0) + (p.reserviert || 0);
  return {
    ok: true, art: 'partner_cockpit',
    partner: { marke_name: c.partner && c.partner.name ? sauberText(c.partner.name) : null, whitelabel: !!(c.partner && c.partner.whitelabel), rolle: k.rolle === 'berater' ? 'Berater' : 'Inhaber' },
    kennzahlen: {
      kunden_verbunden: verbunden.length, kunden_gesamt: L.kunden.length,
      plaetze: { gekauft: p.gekauft || 0, belegt: belegt, frei: p.frei || 0, reserviert: p.reserviert || 0 },
      kunden_ohne_platz: ohnePlatz, kundenstaende: L.staende.length, neue_staende: neu,
      anmerkungen: { entwurf: sum('anm_entwurf'), offen_beim_kunden: sum('anm_offen'), rueckfrage: sum('anm_rueckfrage') },
      aufgaben_offen: aufgabenOffen, meldungen_ungelesen: c.meldungen_ungelesen || 0, anfragen_offen: wartet, uebergaben_laufend: laufend.length
    },
    ansteht: ansteht,
    kunden: kunden,
    uebergaben: L.uebergaben.slice(0, 12).map((u) => uebergabeKarte(u, uebergabeAn(u, L.kunden, L.je))),
    link: link,
    hinweis: HINWEIS_PLATZHALTER + ' Details zu einem Kunden: partner_kunde. Anmerkungen: partner_anmerkung_schreiben, danach partner_rueckmeldung_senden. '
      + 'Eigenes Objekt an einen Kunden: partner_objekt_uebergeben. Einladungen: partner_einladungen, partner_kunde_einladen. Plätze und Team: partner_plaetze. '
      + 'Marke: partner_marke. Aufgaben: partner_aufgaben. Meldungen: partner_meldungen. Plätze kaufen, Marke ändern und Team einladen nur in DealPilot (link).'   /* v6560 */
  };
}

/* ── Kunde finden (nur in der eigenen Liste) ── */
function kundeFinden(L, a) {
  if (a && a.kunden_id) return L.kunden.find((x) => x.id === String(a.kunden_id)) || null;
  const nr = a ? zahl(a.kunde_nr) : null;
  if (nr != null) return L.kunden.find((x) => L.je[x.id].nr === Math.round(nr)) || null;
  return null;
}

/* ── partner_kunde ── */
async function partner_kunde(ctx, a) {
  a = a || {};
  const k = await kontext(ctx, false);
  if (!k) return gesperrt();
  if (!a.kunden_id && a.kunde_nr == null) return { ok: false, art: 'partner_kunde', hinweis: 'Welcher Kunde? Nimm kunden_id oder kunde_nr aus partner_cockpit.' };
  if (!k.rs) return { ok: false, art: 'partner_kunde', gefunden: false, status: 404, hinweis: NICHT_GEFUNDEN };
  const L = await lesen(ctx, k);
  const x = kundeFinden(L, a);
  if (!x) return { ok: false, art: 'partner_kunde', gefunden: false, status: 404, hinweis: NICHT_GEFUNDEN };
  const je = L.je[x.id];
  const staende = L.staende.filter((s) => s.client_id === x.id);
  const karten = [];
  for (const s of staende) {
    const kk = standKarte(s, L.ersatz);
    let anm = [];
    try { anm = await D.anmerkungen(k.rs, s.share_id); } catch (e) { anm = []; }
    kk.liste = (anm || []).map((n) => ({ nr: n.nr, art: n.art, art_text: ART_TEXT[n.art] || 'Hinweis',
      feld: n.feld_label ? ohneNamen(n.feld_label, L.ersatz) : null, reiter: n.reiter || null,
      text: ohneNamen(n.text, L.ersatz), vorschlag: n.vorschlag ? ohneNamen(n.vorschlag, L.ersatz) : null,
      status: n.status === 'offen' && ((n.antwort && String(n.antwort).trim()) || n.bild_antwort) ? 'rueckfrage' : n.status,
      status_text: n.status === 'entwurf' ? 'Entwurf, noch nicht beim Kunden' : n.status === 'erledigt' ? 'erledigt'
        : ((n.antwort && String(n.antwort).trim()) || n.bild_antwort) ? 'Antwort des Kunden' : 'offen beim Kunden',
      antwort: n.antwort ? ohneNamen(n.antwort, L.ersatz) : null, mit_bild: !!n.bild, antwort_mit_bild: !!n.bild_antwort, am: iso(n.created_at || n.erstellt_am) }));
    karten.push(kk);
  }
  const titelJe = {}; karten.forEach((s) => { titelJe[s.stand_id] = s.titel; });
  const aufgaben = aufgabenJeKunde(L.aufgaben, x.id).map(({ a: au, kk }) => ({ aufgabe_id: au.id,
    titel: au.art === 'rueckmeldung' ? 'Rückmeldung zu ' + (titelJe[au.share_id] || 'einem Stand') : ohneNamen(au.titel, L.ersatz),
    art: au.art, art_text: AUFGABE_ART[au.art] || 'Aufgabe', steuerjahr: au.steuerjahr || null,
    status: kk.status, status_text: AUFGABE_STATUS[kk.status] || kk.status, offen: offenAufgabe({ a: au, kk: kk }),
    faellig_am: iso(au.faellig_am), am: iso(au.erstellt_am), grund: kk.grund ? ohneNamen(kk.grund, L.ersatz) : null }));
  const uebergaben = L.uebergaben.filter((u) => { const an = uebergabeAn(u, L.kunden, L.je); return an && an.kunden_id === x.id; })
    .map((u) => uebergabeKarte(u, { bezeichnung: je.bezeichnung, kunde_nr: je.nr }));
  const zugeordnet = L.zuordnungen.filter((z) => z.client_id === x.id).length;
  return {
    ok: true, art: 'partner_kunde',
    kunde: { kunden_id: x.id, kunde_nr: je.nr, bezeichnung: je.bezeichnung, zugang: x.platz_art === 'eigen' ? 'eigener Plan' : 'Partnerplatz',
      platz: !!x.hat_platz, verbunden: !x.getrennt_am, getrennt_am: iso(x.getrennt_am), entzug_frist_bis: iso(x.entzug_frist_bis),
      stufe_text: x.stufe_text || null, freigabe: freigabeKarte(x.freigabe), betreut_von_mir: x.darf !== false,
      verbunden_am: iso(x.verbunden_am || x.created_at), letzte_sendung: iso(x.letzte_sendung), eigene_objekte_zugeordnet: zugeordnet },
    kennzahlen: { staende: karten.length, neu: karten.filter((s) => s.neu).length,
      entwuerfe: karten.reduce((s, y) => s + y.anmerkungen.entwurf, 0), offen_beim_kunden: karten.reduce((s, y) => s + y.anmerkungen.offen, 0),
      rueckfragen: karten.reduce((s, y) => s + y.anmerkungen.rueckfrage, 0), aufgaben_offen: aufgaben.filter((y) => y.offen).length },
    staende: karten, aufgaben: aufgaben, uebergaben: uebergaben,
    darf_schreiben: x.darf !== false && !x.getrennt_am,
    link: D.link(ctx, { zu: 'partner', tab: 'staende' }),
    hinweis: HINWEIS_PLATZHALTER + (x.darf === false ? ' Diesen Kunden betreut ein anderer Berater, du kannst ihn nur ansehen.' : '')
      + (x.getrennt_am ? ' Der Kunde ist nicht mehr verbunden, Anmerkungen gehen nicht mehr.' : ' Anmerkung an einem Stand: partner_anmerkung_schreiben mit stand_id, danach partner_rueckmeldung_senden.')
  };
}

/* ── Stand finden (nur eigene Kundenstände) ── */
async function standFinden(ctx, k, standId) {
  if (!UUID.test(String(standId || ''))) return null;
  const L = await lesen(ctx, k);
  const s = L.staende.find((y) => y.share_id === String(standId));
  if (!s) return null;
  const x = L.kunden.find((y) => y.id === s.client_id);
  return x ? { s: s, x: x, L: L, je: L.je[x.id], titel: objektTitel(s) } : null;
}
function fehlerErg(e, art) {
  const st = e && e.status;
  if (st === 404) return { ok: false, art: art, gefunden: false, status: 404, hinweis: (e && e.detail) || 'Nicht gefunden.' };
  return { ok: false, art: art, status: st || 500, nicht_ausgefuehrt: true, grund: (e && e.message) || 'fehler', hinweis: (e && e.detail) || 'Das hat nicht geklappt. Nichts wurde geändert.' };
}

/* ── partner_anmerkung_schreiben ── */
async function partner_anmerkung_schreiben(ctx, a) {
  a = a || {};
  const k = await kontext(ctx, false);
  if (!k) return gesperrt();
  if (!k.rs) return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: STAND_NICHT_GEFUNDEN };
  const f = await standFinden(ctx, k, a.stand_id);
  if (!f) return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: STAND_NICHT_GEFUNDEN };
  if (f.x.darf === false) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, status: 403, grund: 'fremder_kunde', bestaetigbar: false, hinweis: 'Diesen Kunden betreut ein anderer Berater. Du kannst ihn nur ansehen.' };
  if (f.x.getrennt_am) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, status: 409, grund: 'kunde_getrennt', bestaetigbar: false, hinweis: 'Der Kunde ist nicht mehr verbunden.' };
  const text = String(a.text || '').trim();
  if (!text) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, hinweis: 'Bitte den Text der Anmerkung nennen.' };
  const art = ART_TEXT[a.art] ? a.art : 'hinweis';
  const wo = f.je.bezeichnung + ', ' + f.titel + ' (Stand ' + (f.s.stand_nr || 1) + ')';
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true,
      vorschau: { kunde_bezeichnung: f.je.bezeichnung, stand: f.titel, anmerkung_art: ART_TEXT[art], text: ohneNamen(text, f.L.ersatz), feld: a.feld || null },
      bestaetigungsfrage: 'Soll ich diese Anmerkung (' + ART_TEXT[art] + ') als Entwurf an ' + wo + ' anlegen? Der Kunde sieht sie erst, wenn du die Rückmeldung sendest.' };
  }
  try {
    const n = await D.anmerkungAnlegen(k.rs, ctx.userId, f.s.share_id, { art: art, text: text, feld_label: a.feld ? String(a.feld).slice(0, 200) : undefined });
    const entwuerfe = (f.s.anm_entwurf || 0) + 1;
    return { ok: true, art: 'partner_aktion', aktion: 'anmerkung', stand_id: f.s.share_id, kunde_nr: f.je.nr, nr: n && n.nr, status: 'entwurf',
      entwuerfe: entwuerfe,
      naechster_schritt: { werkzeug: 'partner_rueckmeldung_senden', argumente: { stand_id: f.s.share_id } },
      hinweis: 'Anmerkung ' + (n && n.nr ? n.nr + ' ' : '') + 'als Entwurf angelegt (' + wo + '). ' + entwuerfe + (entwuerfe === 1 ? ' Entwurf liegt' : ' Entwürfe liegen')
        + ' bereit. Der Kunde sieht sie erst nach partner_rueckmeldung_senden.' };
  } catch (e) { return fehlerErg(e, 'partner_aktion'); }
}

/* ── partner_rueckmeldung_senden ── */
async function partner_rueckmeldung_senden(ctx, a) {
  a = a || {};
  const k = await kontext(ctx, false);
  if (!k) return gesperrt();
  if (!k.rs) return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: STAND_NICHT_GEFUNDEN };
  const f = await standFinden(ctx, k, a.stand_id);
  if (!f) return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: STAND_NICHT_GEFUNDEN };
  if (f.x.darf === false) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, status: 403, grund: 'fremder_kunde', bestaetigbar: false, hinweis: 'Diesen Kunden betreut ein anderer Berater. Du kannst ihn nur ansehen.' };
  if (f.x.getrennt_am) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, status: 409, grund: 'kunde_getrennt', bestaetigbar: false, hinweis: 'Der Kunde ist nicht mehr verbunden.' };
  const n = f.s.anm_entwurf || 0;
  if (!n) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, grund: 'keine_anmerkungen', hinweis: 'An diesem Stand liegt kein Entwurf. Erst eine Anmerkung mit partner_anmerkung_schreiben anlegen.' };
  const mail = f.x.mail_rueckmeldung === false ? 'Eine E-Mail an den Kunden ist für ihn ausgeschaltet, er sieht die Aufgabe in DealPilot.' : 'DealPilot schickt dem Kunden eine kurze E-Mail in deiner Marke mit dem Weg zur Aufgabe, ohne die Anmerkungen selbst.';
  const begleit = a.text ? String(a.text).trim().slice(0, 2000) : '';
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true,
      vorschau: { kunde_bezeichnung: f.je.bezeichnung, stand: f.titel, anmerkungen: n, begleittext: begleit ? ohneNamen(begleit, f.L.ersatz) : null },
      bestaetigungsfrage: 'Soll ich ' + n + (n === 1 ? ' Anmerkung' : ' Anmerkungen') + ' zu ' + f.titel + ' an ' + f.je.bezeichnung + ' zurückgeben? Der Kunde bekommt eine Aufgabe in DealPilot. ' + mail };
  }
  try {
    const r = await D.zurueckgeben(k.rs, ctx.userId, f.s.share_id, { text: begleit || undefined }, { basis: D.basis(ctx) });
    const mt = { gesendet: 'E-Mail an den Kunden ist raus.', aus: 'Keine E-Mail, sie ist für diesen Kunden ausgeschaltet.', testadresse: 'Testadresse, keine E-Mail verschickt.',
      dry_run: 'E-Mail im Probebetrieb nicht verschickt.', fehler: 'Die E-Mail ging nicht raus, die Aufgabe steht trotzdem beim Kunden.' };
    return { ok: true, art: 'partner_aktion', aktion: 'rueckmeldung', stand_id: f.s.share_id, kunde_nr: f.je.nr, anzahl: r && r.anzahl, aufgabe_id: r && r.aufgabe_id,
      mail: r && r.mail ? r.mail.status : null,
      hinweis: (r && r.anzahl) + (r && r.anzahl === 1 ? ' Anmerkung ist' : ' Anmerkungen sind') + ' bei ' + f.je.bezeichnung + ' als Aufgabe angekommen. ' + (mt[r && r.mail && r.mail.status] || '') };
  } catch (e) { return fehlerErg(e, 'partner_aktion'); }
}

/* ── partner_objekt_uebergeben ── */
async function partner_objekt_uebergeben(ctx, a) {
  a = a || {};
  const k = await kontext(ctx, a.bestaetigt === true);
  if (!k) return gesperrt();
  if (!UUID.test(String(a.objekt_id || ''))) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, hinweis: 'Welches Objekt? Nimm die id aus objekte_liste (nur eigene Objekte).' };
  const o = await D.eigenesObjekt(ctx.userId, a.objekt_id);
  if (!o) return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: 'Dieses Objekt gibt es in deinem Bestand nicht. Übergeben gehen nur eigene Objekte, keine Kundenstände.' };
  let email = null, an = null, name = null;
  if (a.kunden_id || a.kunde_nr != null) {
    if (!k.rs) return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: NICHT_GEFUNDEN };
    const L = await lesen(ctx, k);
    const x = kundeFinden(L, a);
    if (!x) return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: NICHT_GEFUNDEN };
    email = x.email || await D.kundeEmail(k.rs.id, x.id);
    an = L.je[x.id].bezeichnung; name = x.display_name || null;
  } else if (a.email) {
    email = String(a.email).trim().toLowerCase();
    if (!EMAIL_RX.test(email)) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, hinweis: 'Die E-Mail-Adresse sieht nicht gültig aus.' };
    an = 'eine neue Adresse'; name = a.empfaenger_name ? String(a.empfaenger_name).trim().slice(0, 120) : null;
  } else {
    return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, hinweis: 'An wen? kunden_id bzw. kunde_nr eines Kunden oder die E-Mail-Adresse einer neuen Person.' };
  }
  if (!email) return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, hinweis: 'Für diesen Kunden ist keine E-Mail-Adresse hinterlegt.' };
  const z = require('../objektUebergabe').zusammenfassung(o.data);
  const titel = z.adresse + (o.seq_no ? ' (' + o.seq_no + ')' : '');
  let vp = null;
  if (k.rs) { try { vp = await D.vorpruefung(k.rs.id, email); } catch (e) { vp = null; } }
  else vp = { bestehender_mandant: false, frei: 0, reserviert: 0, kann_senden: false, platz_moeglich: false };
  if (vp && !vp.kann_senden) {
    return { ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, grund: 'kein_freier_platz', status: 409,
      hinweis: 'Für eine neue Person braucht die Übergabe einen freien Kundenplatz, gerade ist keiner frei. Plätze verwaltest du in DealPilot (Partner-Cockpit, Verwaltung).',
      link: D.link(ctx, { zu: 'partner', tab: 'verwaltung' }) };
  }
  const platz = a.platz_mitschicken === true && !!(vp && vp.platz_moeglich);
  const nachricht = a.nachricht ? String(a.nachricht).trim().slice(0, 600) : '';
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true,
      vorschau: { objekt: titel, objektart: z.objektart, score: z.score, stufe: z.stufe ? z.stufe.wort : null, ziel: an,
        bestehender_kunde: !!(vp && vp.bestehender_mandant), kundenplatz_mitschicken: platz, freie_plaetze: vp ? vp.frei : null, nachricht: nachricht || null },
      bestaetigungsfrage: 'Soll ich ' + titel + ' an ' + an + ' übergeben? DealPilot schickt eine E-Mail in deiner Marke mit einem Link, 30 Tage gültig. '
        + 'Der Empfänger bekommt eine Kopie, dein Objekt bleibt bei dir.' + (platz ? ' Ein freier Kundenplatz wird dafür reserviert.' : '')
        + (a.platz_mitschicken === true && !platz ? ' Einen Kundenplatz schicke ich nicht mit, ' + (vp && vp.bestehender_mandant ? 'der Kunde ist schon verbunden.' : 'es ist keiner frei.') : '') };
  }
  try {
    const r = await D.uebergabeAnlegen({ resellerId: k.rs.id, userId: ctx.userId, objectId: o.id, email: email, anzeigeName: name || undefined,
      nachricht: nachricht || undefined, basis: D.basis(ctx), platzMitschicken: platz });
    const u = (r && r.uebergabe) || {};
    const mt = { gesendet: 'Die E-Mail ist raus.', testadresse: 'Testadresse, keine E-Mail verschickt.', dry_run: 'E-Mail im Probebetrieb nicht verschickt.', fehler: 'Die E-Mail ging nicht raus. Die Übergabe steht, du kannst sie in DealPilot widerrufen und neu senden.' };
    return { ok: true, art: 'partner_aktion', aktion: 'uebergabe', uebergabe_id: u.id, objekt_id: o.id, ziel: an, platz_reserviert: !!u.lizenz_id,
      gueltig_bis: iso(u.expires_at), mail: r && r.mail ? r.mail.status : null,
      hinweis: titel + ' ist an ' + an + ' übergeben. ' + (mt[r && r.mail && r.mail.status] || '') + ' Den Stand siehst du in partner_cockpit unter Übergaben.' };
  } catch (e) {
    const t = { kein_freier_platz: 'Gerade ist kein Kundenplatz frei. Nichts gesendet.', tagesgrenze: 'Die Tagesgrenze für Übergaben ist erreicht. Morgen geht es wieder.',
      eigene_adresse: 'Das ist deine eigene Adresse.', email_ungueltig: 'Die E-Mail-Adresse ist ungültig.', kein_partner: 'Dein Konto gehört zu keinem Partnerkonto.' };
    const x = fehlerErg(e, 'partner_aktion');
    if (e && t[e.message]) x.hinweis = t[e.message];
    return x;
  }
}

/* ── Markdown für Clients ohne Ansicht ── */
function art(e) { return e && typeof e === 'object' && ARTEN[e.art] ? e.art : null; }
function eur(n) { return n == null ? 'nicht hinterlegt' : Math.round(n).toLocaleString('de-DE') + ' €'; }
function zelle(s) { return String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' '); }
function tab(kopf, zeilen) { return '| ' + kopf.join(' | ') + ' |\n|' + kopf.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n'); }
function scoreText(s, st) { return s == null ? 'kein Score' : s + (st ? ' (' + st.wort + ')' : ''); }
function markdown(e) {
  if (!e || e.ok === false) return (e && (e.hinweis || e.bestaetigungsfrage)) || 'Nichts gefunden.';
  if (e.art === 'partner_aktion') return e.hinweis || 'Erledigt.';
  if (PP.ARTEN[e.art]) return PP.markdown(e);   /* v6560 */
  const t = [];
  if (e.art === 'partner_cockpit') {
    const z = e.kennzahlen || {}, p = z.plaetze || {};
    t.push('## Partner-Cockpit' + (e.partner && e.partner.marke_name ? ': ' + e.partner.marke_name : ''));
    t.push(tab(['Kennzahl', 'Wert'], [['Kunden verbunden', z.kunden_verbunden], ['Plätze belegt', p.belegt + ' von ' + p.gekauft + (p.reserviert ? ', davon ' + p.reserviert + ' reserviert' : '')],
      ['Plätze frei', p.frei], ['Neue Kundenstände', z.neue_staende || 0], ['Anmerkungen als Entwurf', (z.anmerkungen || {}).entwurf || 0],
      ['Anmerkungen offen beim Kunden', (z.anmerkungen || {}).offen_beim_kunden || 0], ['Antworten der Kunden', (z.anmerkungen || {}).rueckfrage || 0],
      ['Aufgaben offen', z.aufgaben_offen || 0], ['Meldungen ungelesen', z.meldungen_ungelesen || 0], ['Übergaben laufend', z.uebergaben_laufend || 0]]));
    if ((e.ansteht || []).length) t.push('**Was ansteht**\n' + e.ansteht.map((x) => '- ' + x.text).join('\n'));
    if ((e.kunden || []).length) t.push('**Kunden**\n\n' + tab(['Kunde', 'Zugang', 'Platz', 'Freigabe', 'Stände', 'Bester Score', 'Offen'], e.kunden.map((k) => [k.bezeichnung + (k.verbunden ? '' : ' (getrennt)'),
      k.zugang, k.platz ? 'ja' : 'nein', k.freigabe.text, k.objekte_anzahl, scoreText(k.bester_score, k.bester_score != null ? stufeZu(k.bester_score) : null),
      [k.neu ? k.neu + ' neu' : '', k.rueckfragen ? k.rueckfragen + ' Antworten' : '', k.entwuerfe ? k.entwuerfe + ' Entwürfe' : '', k.aufgaben_offen ? k.aufgaben_offen + ' Aufgaben' : ''].filter(Boolean).join(', ') || 'nichts'])));
    if ((e.uebergaben || []).length) t.push('**Übergaben**\n\n' + tab(['Objekt', 'An', 'Stand', 'Am'], e.uebergaben.map((u) => [u.titel, u.ziel, u.status_text, datumDe(u.am)])));
  } else if (e.art === 'partner_kunde') {
    const k = e.kunde || {};
    t.push('## ' + k.bezeichnung + ' · ' + k.zugang + (k.platz ? ' mit Platz' : '') + (k.verbunden ? '' : ' · getrennt'));
    t.push('Freigabe: ' + k.freigabe.text + (k.freigabe.bereiche.length ? ' (' + k.freigabe.bereiche.join(', ') + ')' : '') + (k.stufe_text ? ' · Stufe ' + k.stufe_text : ''));
    if ((e.staende || []).length) {
      t.push('**Gesendete Stände**\n\n' + tab(['Objekt', 'Stand', 'Score', 'Kaufpreis', 'Cashflow im Monat', 'Anmerkungen'], e.staende.map((s) => [s.titel + (s.neu ? ' (neu)' : ''),
        s.stand_nr + ' vom ' + datumDe(s.stand_am), scoreText(s.score, s.stufe), eur(s.kaufpreis), s.cashflow_monat == null ? 'nicht hinterlegt' : eur(s.cashflow_monat),
        [s.anmerkungen.entwurf ? s.anmerkungen.entwurf + ' Entwurf' : '', s.anmerkungen.offen ? s.anmerkungen.offen + ' offen' : '', s.anmerkungen.rueckfrage ? s.anmerkungen.rueckfrage + ' Antwort' : '', s.anmerkungen.erledigt ? s.anmerkungen.erledigt + ' erledigt' : ''].filter(Boolean).join(', ') || 'keine'])));
      e.staende.forEach((s) => { if ((s.liste || []).length) t.push('**Anmerkungen zu ' + s.titel + '**\n' + s.liste.map((n) => '- ' + n.nr + '. ' + n.art_text + (n.feld ? ' (' + n.feld + ')' : '') + ': ' + n.text + ' · ' + n.status_text + (n.antwort ? ' · Antwort: ' + n.antwort : '')).join('\n')); });
    } else t.push('Dieser Kunde hat noch nichts gesendet.');
    if ((e.aufgaben || []).length) t.push('**Aufgaben**\n' + e.aufgaben.map((x) => '- ' + x.titel + ' · ' + x.status_text + (x.faellig_am ? ' · fällig ' + datumDe(x.faellig_am) : '')).join('\n'));
    if ((e.uebergaben || []).length) t.push('**Übergaben an diesen Kunden**\n' + e.uebergaben.map((u) => '- ' + u.titel + ' · ' + u.status_text + ' · ' + datumDe(u.am)).join('\n'));
  }
  if (e.link) t.push('[In DealPilot öffnen](' + e.link + ')');
  return t.join('\n\n');
}

/* ── Werkzeuge ── */
const KUNDE_PARAM = {
  kunden_id: { type: 'string', description: 'kunden_id aus partner_cockpit (bevorzugt)' },
  kunde_nr: { type: 'integer', minimum: 1, description: 'Die Zahl aus „Kunde 3“ in partner_cockpit, nur wenn keine kunden_id vorliegt' }
};
const WERKZEUGE = [
  { name: 'partner_cockpit', stufe: 'lesen', fn: partner_cockpit, titel: 'Partner-Cockpit',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Das Partner-Cockpit aus DealPilot mit Ansicht: Kundenplätze (gekauft, belegt, frei, reserviert), verbundene Kunden, neue Kundenstände, '
      + 'Anmerkungen (Entwurf, offen beim Kunden, Antworten), offene Aufgaben, ungelesene Meldungen, laufende Übergaben und was ansteht. Dazu jeder Kunde als '
      + 'Karte mit seinen gesendeten Objekten und Score. Kunden heißen Kunde 1, Kunde 2 usw., Namen und E-Mail-Adressen bleiben in DealPilot. '
      + 'Nur für Konten mit Partner-Paket bzw. Berater im Team eines Partners. Wann nehmen: „zeig mir mein Partner-Cockpit“, „wie viele Plätze habe ich frei?“, '
      + '„was haben meine Kunden geschickt?“, „was steht bei meinen Kunden an?“. Wann nicht: eigene Objekte (objekte_liste, portfolio_lesen), Details eines Kunden (partner_kunde).',
    parameter: { type: 'object', additionalProperties: false, properties: {} } },
  { name: 'partner_kunde', stufe: 'lesen', fn: partner_kunde, titel: 'Partner: ein Kunde',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Ein Kunde im Partner-Cockpit mit Ansicht: Zugang (Partnerplatz oder eigener Plan), Platz, Stufe, Freigabe (dauerhaft oder einmal, Bereiche wie Steuer), '
      + 'jeder gesendete Stand mit Kaufpreis, Rendite, Cashflow, DSCR, Score und den Anmerkungen samt Antwort des Kunden, dazu Aufgaben (z. B. Steuerjahr anfordern) '
      + 'und Übergaben an ihn. Nur eigene Kunden. Wann nehmen: „was hat Kunde 2 geschickt?“, „hat Kunde 1 meine Anmerkungen beantwortet?“, „welche Freigabe hat Kunde 3?“, '
      + 'vor partner_anmerkung_schreiben (liefert stand_id). Wann nicht: Überblick über alle Kunden (partner_cockpit), eigene Objekte (objekt_steckbrief).',
    parameter: { type: 'object', additionalProperties: false, properties: Object.assign({}, KUNDE_PARAM) } },
  { name: 'partner_anmerkung_schreiben', stufe: 'schreiben', fn: partner_anmerkung_schreiben, titel: 'Partner: Anmerkung schreiben',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    beschreibung: 'Legt eine Anmerkung als Entwurf an einem Kundenstand an, wie im Partner-Cockpit der App (Hinweis, Bitte prüfen oder Bitte nachreichen, optional mit Feld). '
      + 'Der Kunde sieht sie erst nach partner_rueckmeldung_senden. Erster Aufruf nur Rückfrage, angelegt erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: „schreib Kunde 2 zum Kaufpreis, er soll den Kaufvertrag nachreichen“, „merk an, dass die Miete zu hoch angesetzt ist“. '
      + 'Wann nicht: an eigenen Objekten (felder_aendern), ohne stand_id aus partner_kunde, ohne Ja des Nutzers.',
    parameter: { type: 'object', additionalProperties: false, required: ['stand_id', 'text'], properties: {
      stand_id: { type: 'string', description: 'stand_id des Kundenstands aus partner_kunde' },
      text: { type: 'string', maxLength: 2000, description: 'Text der Anmerkung, wie der Nutzer ihn sagt. Keine Namen ergänzen' },
      art: { type: 'string', enum: ['hinweis', 'pruefen', 'nachreichen'], description: 'hinweis (Vorgabe), pruefen (Bitte prüfen) oder nachreichen (Bitte nachreichen)' },
      feld: { type: 'string', maxLength: 200, description: 'Optional: welches Feld gemeint ist, z. B. Kaufpreis oder Nettokaltmiete' } } } },
  { name: 'partner_rueckmeldung_senden', stufe: 'schreiben', fn: partner_rueckmeldung_senden, titel: 'Partner: Rückmeldung an Kunden',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    beschreibung: 'Gibt alle Entwürfe eines Kundenstands an den Kunden zurück („Zurück an Kunden“ in der App): der Kunde bekommt eine Aufgabe in DealPilot und, '
      + 'wenn für ihn eingeschaltet, eine kurze E-Mail in der Marke des Partners. Erster Aufruf nur Rückfrage mit Zahl der Anmerkungen, gesendet erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: „gib Kunde 2 die Anmerkungen zurück“, „schick die Rückmeldung“. Wann nicht: solange kein Entwurf vorliegt (partner_anmerkung_schreiben), ohne Ja des Nutzers.',
    parameter: { type: 'object', additionalProperties: false, required: ['stand_id'], properties: {
      stand_id: { type: 'string', description: 'stand_id des Kundenstands aus partner_kunde' },
      text: { type: 'string', maxLength: 2000, description: 'Optional: kurzer Begleittext an den Kunden, wörtlich vom Nutzer' } } } },
  { name: 'partner_objekt_uebergeben', stufe: 'schreiben', fn: partner_objekt_uebergeben, titel: 'Partner: Objekt an Kunden übergeben',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    beschreibung: 'Übergibt ein EIGENES Objekt an einen Kunden wie im Partner-Cockpit (Reiter Übergeben): DealPilot schickt eine E-Mail in der Marke des Partners '
      + 'mit einem Link, 30 Tage gültig. Der Empfänger bekommt eine Kopie, das Objekt bleibt beim Partner. An einen bestehenden Kunden (kunden_id oder kunde_nr) '
      + 'oder an eine neue E-Mail-Adresse (braucht einen freien Kundenplatz, optional platz_mitschicken). Erster Aufruf nur Rückfrage, gesendet erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: „schick das Objekt 2026-004 an Kunde 2“, „übergib die Wohnung an diese Adresse“. Wann nicht: Kundenstände (die gehören dem Kunden), '
      + 'Kunden einladen ohne Objekt (in DealPilot), ohne Ja des Nutzers.',
    parameter: { type: 'object', additionalProperties: false, required: ['objekt_id'], properties: Object.assign({
      objekt_id: { type: 'string', description: 'id des eigenen Objekts aus objekte_liste' } }, KUNDE_PARAM, {
      email: { type: 'string', maxLength: 254, description: 'Nur für eine neue Person: E-Mail-Adresse, wörtlich vom Nutzer' },
      empfaenger_name: { type: 'string', maxLength: 120, description: 'Optional, nur für eine neue Person: Name für die Anrede in der E-Mail, wörtlich vom Nutzer' },
      nachricht: { type: 'string', maxLength: 600, description: 'Optional: ein persönlicher Satz für die E-Mail, wörtlich vom Nutzer' },
      platz_mitschicken: { type: 'boolean', description: 'Nur für eine neue Person: einen freien Kundenplatz für sie reservieren' } }) } }
];

function registrieren(eigene) {
  WERKZEUGE.concat(PP.WERKZEUGE).forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });   /* v6560 · Portal-Werkzeuge dazu */
  const B = require('./bestaetigung').VORSCHAU;
  B.partner_anmerkung_schreiben = 'fn'; B.partner_rueckmeldung_senden = 'fn'; B.partner_objekt_uebergeben = 'fn';
  PP.SCHREIBENDE.forEach((n) => { B[n] = 'fn'; });   /* v6560 · ohne bestaetigt nur die Rückfrage aus dem Werkzeug */
}

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, WERKZEUGE, NAMEN, TEXT_GESPERRT, registrieren, uiHtml, art, markdown,
  zugang, filtern, istPartnerWerkzeug, nummerieren, ersatzListe, ohneNamen, objektTitel,
  /* v6560 · für services/mcp/partnerPortal.js */ kontext, lesen, kundeFinden, gesperrt, fehlerErg, sauberText, datumDe, HINWEIS_PLATZHALTER, NICHT_GEFUNDEN, deps: () => D, PP,
  partner_cockpit, partner_kunde, partner_anmerkung_schreiben, partner_rueckmeldung_senden, partner_objekt_uebergeben, _setzeDeps };
