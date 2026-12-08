'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/partnerPortal.js — v6560 · DealPilot für Claude: das Partner-Portal im Connector
 *
 * Marcel 08.12.2026: „das Partner Portal sollte auch im mcp abgebildet werden“.
 *
 * v6520 brachte das Partner-COCKPIT (services/mcp/partner.js: Übersicht, ein Kunde, Anmerkung, Rückmeldung, Übergabe). Das PORTAL
 * ist mehr (frontend/js/partner-kunden.js Reiter Kunden & Plätze, Einladen, Aufgaben, Meldungen, Verwaltung, dazu
 * frontend/js/reseller-portal.js Branding und Plätze). Bestand und Abgleich: Dateien/MCP/BERICHT-partner-portal-mcp-2026-12-08.md.
 *
 * LESEN (frei, mit Ansicht ui://dealpilot/partner-v6560.html, dieselbe wie das Cockpit):
 *   partner_einladungen   offene Einladungen an neue Adressen und Anfragen an bestehende Konten (Code oder E-Mail), Adresse nur maskiert
 *   partner_plaetze       Kundenplätze (gekauft, belegt, reserviert, frei, Abrechnungsweise, läuft bis), wer einen Platz hat und wer
 *                         wartet, Teamplätze und Team (Inhaber, Berater 1 …), ohne Preise. Kaufen und Kündigen nur in DealPilot.
 *   partner_marke         Whitelabel-Stand: Name, an oder aus, Logo hinterlegt (hell, dunkel), Darstellung, Farben, Dokumente, Kontakt
 *   partner_aufgaben      alle Aufgaben an Kunden mit Stand je Kunde
 *   partner_meldungen     Meldungen des Portals (Verbindung, Freigabe, Antworten …), neueste zuerst
 * SCHREIBEN (nur über das Bestätigungstor, services/mcp/bestaetigung.js VORSCHAU 'fn': ohne bestaetigt nur die Rückfrage):
 *   partner_kunde_einladen        wie POST /partner/einladen (partnerKunden.einladen). Testadressen (.test, .invalid, example.*):
 *                                 einladen OHNE Mailweg (basis null), es geht nichts über SMTP.
 *   partner_einladung_widerrufen  Einladung (POST /reseller/invites/:id/revoke, nur Inhaber) bzw. Anfrage (POST /partner/anfragen/:id/zurueckziehen)
 *   partner_platz_zuweisen        freien Kundenplatz geben (POST /partner/kunden/:id/platz). Kein Kauf: ohne freien Platz nur der Weg in die App.
 *   partner_aufgabe_anlegen       POST /partner/aufgaben (partnerKunden.aufgabeAnlegen), nur eigene, verbundene Kunden
 *   partner_aufgabe_erinnern      POST /partner/aufgaben/:id/erinnern
 *   partner_aufgabe_abschliessen  POST /partner/aufgaben/:id/abschliessen
 *   partner_uebergabe_widerrufen  POST /reseller/uebergaben/:id/widerrufen (objektUebergabe.widerrufen, reservierter Platz wird frei)
 *   partner_meldungen_gelesen     POST /partner/meldungen/gelesen
 * BEWUSST NICHT (Geld, Stripe, Vertrag, Konto, Optik der Marke): Plätze oder Teamplätze kaufen, ändern, kündigen, Platz entziehen,
 *   Kunde trennen oder entfernen, Stufe, Rechte und Kontingent, Marke und Logo ändern, Team einladen oder entfernen, Kundenstand
 *   übernehmen, Verbindungscode einlösen, Aufgaben, Meldungen oder Anmerkungen löschen. Dafür steht der Stand hier und der Link in die App.
 *
 * Rechte wie partner.js: nur Partner-Plan oder Berater im Team (filtern, mcpRpc). Berater schreiben nur an eigene Kunden
 * (partnerTeam.darfKunde, Feld darf aus dem Cockpit), Einladungen zurückziehen und Plätze sehen wie in der App.
 * Datenschutz wie partner.js: Kunden „Kunde n“, Teammitglieder „Berater n“, eingeladene Adressen maskiert (a…@b….de),
 * Freitexte durch den Namensersatz. Rechnungen nie doppelt: jede Aktion ruft den Service der App.
 * ═══════════════════════════════════════════════════════════════════════════ */

const PA = () => require('./partner');
const q = (sql, p) => require('../../db/pool').query(sql, p);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const STANDARD = {
  branding: async (rsId) => {
    const r = await q(`SELECT brand_name, whitelabel_enabled, brand_accent, brand_accent_hi, brand_accent_lo, brand_obsidian, brand_mail_accent,
        (brand_logo_b64 IS NOT NULL AND brand_logo_b64 <> '') AS logo_hell, (brand_logo_dark_b64 IS NOT NULL AND brand_logo_dark_b64 <> '') AS logo_dunkel,
        brand_logo_darstellung, brand_logo_groesse, brand_logo_pdf_groesse, brand_logo_ausrichtung, brand_pdf_light,
        brand_company, brand_tagline, brand_address, brand_plz, brand_city, brand_phone, brand_email, brand_website
        FROM resellers WHERE id = $1`, [rsId]);
    return r.rows[0] || {};
  },
  abrechnung: async (rsId) => {
    const r = await q(`SELECT MAX(billing_cycle) AS zyklus, MAX(current_period_end) AS bis FROM licenses WHERE reseller_id = $1 AND kind = 'client'`, [rsId]);
    return r.rows[0] || {};
  },
  meldungen: (rs, o) => require('../partnerKunden').meldungen(rs, o),
  meldungenGelesen: (rs) => require('../partnerKunden').meldungenGelesen(rs),
  einladen: (rs, uid, b, basis) => require('../partnerKunden').einladen(rs, uid, b, basis),
  anfrageZurueckziehen: (rs, id) => require('../partnerKunden').anfrageZurueckziehen(rs, id),
  einladungWiderrufen: (rsId, id) => require('../resellerService').revokeInvite(rsId, id),
  kundeEinstellen: (rs, id) => require('../partnerKunden').kundeEinstellen(rs, id, {}),
  platzGeben: (rsId, id) => require('../resellerService').assignSeat(rsId, id),
  aufgabeAnlegen: (rs, uid, b) => require('../partnerKunden').aufgabeAnlegen(rs, uid, b),
  aufgabeErinnern: (rs, id, clientId) => require('../partnerKunden').aufgabeErinnern(rs, id, clientId),
  aufgabeAbschliessen: (rs, id) => require('../partnerKunden').aufgabeAbschliessen(rs, id),
  uebergabeWiderrufen: (rsId, id) => require('../objektUebergabe').widerrufen(rsId, id),
  istTestadresse: (e) => require('../mailerService').istTestadresse(e)
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const ART_EINLADUNG = { einladung: 'neue Adresse, Einladung per E-Mail', anfrage_einladung: 'bestehendes Konto, Anfrage per E-Mail', anfrage_code: 'bestehendes Konto, Verbindungscode' };
const AUFGABE_ART = { steuerjahr: 'Steuerjahr anfordern', bestand_senden: 'Bestand senden', frei: 'Aufgabe', rueckmeldung: 'Rückmeldung zu Anmerkungen' };
const AUFGABE_STATUS = { offen: 'offen', gesehen: 'gesehen', in_arbeit: 'in Arbeit', erledigt: 'erledigt', abgelehnt: 'abgelehnt', widerrufen: 'zurückgezogen' };
const MELDUNG_ART = { anmerkung_antwort: 'Antwort auf Anmerkung', freigabe_geaendert: 'Freigabe geändert', freigabe_widerrufen: 'Freigabe widerrufen',
  frist_laeuft: 'Frist läuft', getrennt: 'Verbindung getrennt', kunde_entfernt: 'Kunde entfernt', verbindung_abgelehnt: 'Anfrage abgelehnt',
  verbindung_angenommen: 'Anfrage angenommen', zurueckgezogen: 'Sendung zurückgezogen', gesendet: 'Neuer Stand', aufgabe: 'Aufgabe' };
const DARSTELLUNG = { logo: 'nur Logo', logo_name: 'Logo und Name', name: 'nur Name' };

/* ── Bausteine ── */
function iso(d) { if (!d) return null; const x = new Date(d); return isNaN(x) ? null : x.toISOString(); }
function maske(email) {
  const e = String(email || '').trim().toLowerCase();
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(e);
  if (!m) return 'Adresse hinterlegt';
  const teile = m[2].split('.');
  const tld = teile.length > 1 ? teile.pop() : '';
  return m[1].slice(0, 1) + '…@' + (teile.join('.').slice(0, 1) || '') + '…' + (tld ? '.' + tld : '');   /* kein Sternchen: die Rückfrage des Tors entfernt * (Telegram-Fettdruck) */
}
function hex(v) { return /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v).toUpperCase() : null; }
function frei(t) { return String(t == null ? '' : t).trim(); }
function link(ctx, tab) { return PA().deps().link(ctx, { zu: 'partner', tab: tab }); }
function nichtAusgefuehrt(hinweis, extra) { return Object.assign({ ok: false, art: 'partner_aktion', nicht_ausgefuehrt: true, bestaetigbar: false, hinweis: hinweis }, extra || {}); }
function nichtGefunden(hinweis) { return { ok: false, art: 'partner_aktion', gefunden: false, status: 404, hinweis: hinweis }; }
function kopfPartner(k, c) {
  return { marke_name: c && c.partner && c.partner.name ? PA().sauberText(c.partner.name) : null, whitelabel: !!(c && c.partner && c.partner.whitelabel),
    rolle: k.rolle === 'berater' ? 'Berater' : 'Inhaber' };
}
async function basis(ctx, k) {
  const z = await PA().kontext(ctx, false);
  if (!z) return null;
  return z;
}

/** Einladungen und Anfragen in fester Reihenfolge (ältere zuerst), „Einladung n“. */
function einladungsListe(c) {
  const l = [];
  (c.einladungen || []).forEach((x) => l.push({ id: x.id, typ: 'einladung', art: 'einladung', email: x.email, am: x.invited_at, bis: x.expires_at }));
  (c.anfragen || []).forEach((x) => l.push({ id: x.id, typ: 'anfrage', art: x.quelle === 'code' ? 'anfrage_code' : 'anfrage_einladung', email: x.email, am: x.erstellt_am, bis: null, platz: !!x.platz_mitgeben }));
  l.sort((a, b) => (String(iso(a.am) || '') < String(iso(b.am) || '') ? -1 : String(iso(a.am) || '') > String(iso(b.am) || '') ? 1 : String(a.id) < String(b.id) ? -1 : 1));
  return l.map((x, i) => Object.assign(x, { nr: i + 1, bezeichnung: 'Einladung ' + (i + 1) }));
}
function einladungKarte(x, rolle) {
  return { einladung_id: x.id, nr: x.nr, bezeichnung: x.bezeichnung, art: x.art, art_text: ART_EINLADUNG[x.art], adresse: maske(x.email),
    eingeladen_am: iso(x.am), gueltig_bis: iso(x.bis), platz_mitgeben: x.typ === 'anfrage' ? x.platz : null,
    zurueckziehbar: x.typ === 'anfrage' || rolle === 'owner' };
}

/* ── partner_einladungen ── */
async function partner_einladungen(ctx) {
  const k = await basis(ctx);
  if (!k) return PA().gesperrt();
  if (!k.rs) return { ok: true, art: 'partner_einladungen', einladungen: [], kennzahlen: { offen: 0, neue_adressen: 0, bestehende_konten: 0 }, link: link(ctx, 'einladen'),
    hinweis: 'Noch keine Einladungen. Einen Kunden lädst du mit partner_kunde_einladen ein.' };
  const c = await PA().deps().cockpit(k.rs, ctx.userId);
  const l = einladungsListe(c || {}).map((x) => einladungKarte(x, k.rolle));
  return { ok: true, art: 'partner_einladungen', partner: kopfPartner(k, c),
    kennzahlen: { offen: l.length, neue_adressen: l.filter((x) => x.art === 'einladung').length, bestehende_konten: l.filter((x) => x.art !== 'einladung').length,
      plaetze_frei: ((c && c.pool) || {}).frei || 0 },
    einladungen: l, link: link(ctx, 'kunden'),
    hinweis: 'Eingeladene Adressen stehen hier nur gekürzt, Namen zeigt DealPilot. Neue Einladung: partner_kunde_einladen. Zurückziehen: partner_einladung_widerrufen mit einladung_id.'
      + (k.rolle === 'berater' ? ' Einladungen an neue Adressen zieht nur der Inhaber zurück.' : '') };
}

/* ── partner_plaetze ── */
async function partner_plaetze(ctx) {
  const k = await basis(ctx);
  if (!k) return PA().gesperrt();
  const leer = { gekauft: 0, zugewiesen: 0, reserviert: 0, frei: 0 };
  if (!k.rs) return { ok: true, art: 'partner_plaetze', kundenplaetze: Object.assign({ abrechnung: null, laeuft_bis: null }, leer), kunden_mit_platz: [], kunden_warten: [],
    kunden_eigener_plan: 0, teamplaetze: { plaetze: 0, belegt: 0, frei: 0 }, team: [], link: link(ctx, 'verwaltung'),
    hinweis: 'Noch keine Kundenplätze. Plätze buchst du in DealPilot (Partner-Cockpit, Verwaltung, Plätze und Abo).' };
  const L = await PA().lesen(ctx, k);
  const c = L.c, p = Object.assign({}, leer, c.pool || {});
  let ab = {};
  try { ab = await D.abrechnung(k.rs.id); } catch (e) { ab = {}; }
  const verbunden = L.kunden.filter((x) => !x.getrennt_am);
  const kurz = (x) => ({ kunden_id: x.id, kunde_nr: L.je[x.id].nr, bezeichnung: L.je[x.id].bezeichnung, betreut_von_mir: x.darf !== false,
    entzug_frist_bis: iso(x.entzug_frist_bis) });
  const mit = verbunden.filter((x) => x.hat_platz).map(kurz);
  const warten = verbunden.filter((x) => x.platz_art === 'platz' && !x.hat_platz).map(kurz);
  const reserv = L.uebergaben.filter((u) => u.platz_reserviert && (u.status === 'gesendet' || u.status === 'geoeffnet')).length;
  const t = c.team || {};
  let bn = 0;
  const team = (t.mitglieder || []).map((m) => {
    const owner = m.rolle === 'owner';
    if (!owner) bn += 1;
    return { bezeichnung: owner ? 'Inhaber' : 'Berater ' + bn, rolle: owner ? 'Inhaber' : 'Berater', kunden: m.kunden || 0,
      ich: String(m.user_id) === String(ctx.userId) };
  });
  return {
    ok: true, art: 'partner_plaetze', partner: kopfPartner(k, c),
    kundenplaetze: { gekauft: p.gekauft || 0, zugewiesen: p.zugewiesen || 0, reserviert: p.reserviert || 0, frei: p.frei || 0,
      abrechnung: ab.zyklus === 'jaehrlich' ? 'jährlich' : ab.zyklus === 'monatlich' ? 'monatlich' : null, laeuft_bis: iso(ab.bis),
      reserviert_fuer_uebergaben: reserv, abo_ueber_dealpilot: !!k.rs.stripe_subscription_id },
    kunden_mit_platz: mit, kunden_warten: warten, kunden_eigener_plan: verbunden.filter((x) => x.platz_art === 'eigen').length,
    teamplaetze: { plaetze: t.plaetze || 0, kostenlos: t.kostenlos || 0, bezahlt: t.bezahlt || 0, belegt: t.belegt || 0, frei: t.frei || 0, ueberbelegt: t.ueberbelegt || 0,
      einladungen_offen: (t.einladungen || []).length },
    team: team, ich_rolle: k.rolle === 'berater' ? 'Berater' : 'Inhaber',
    link: link(ctx, 'verwaltung'),
    hinweis: 'Kunden heißen Kunde 1, Kunde 2, Teammitglieder Berater 1, Berater 2, die Namen zeigt DealPilot. '
      + (warten.length && p.frei ? 'Einem wartenden Kunden gibst du mit partner_platz_zuweisen einen freien Platz. ' : '')
      + 'Plätze und Teamplätze buchen, ändern oder kündigen geht nur in DealPilot (link), dort stehen auch die Preise.'
  };
}

/* ── partner_marke ── */
async function partner_marke(ctx) {
  const k = await basis(ctx);
  if (!k) return PA().gesperrt();
  const b = k.rs ? await D.branding(k.rs.id).catch(() => ({})) : {};
  const t = (v) => (frei(v) ? PA().sauberText(frei(v)) : null);
  const farben = { akzent: hex(b.brand_accent), akzent_hell: hex(b.brand_accent_hi), akzent_dunkel: hex(b.brand_accent_lo), grund: hex(b.brand_obsidian), mail: hex(b.brand_mail_accent) };
  const zahlOder = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));
  return {
    ok: true, art: 'partner_marke',
    marke: { name: t(b.brand_name), whitelabel: !!b.whitelabel_enabled,
      wirkung: b.whitelabel_enabled ? 'Deine Kunden sehen deine Marke in der App, in E-Mails und Dokumenten.' : 'Whitelabel ist aus, deine Kunden sehen DealPilot.' },
    logo: { hell: !!b.logo_hell, dunkel: !!b.logo_dunkel, darstellung: DARSTELLUNG[b.brand_logo_darstellung] || (b.brand_logo_darstellung ? String(b.brand_logo_darstellung) : null),
      groesse_pct: zahlOder(b.brand_logo_groesse), pdf_groesse_pct: zahlOder(b.brand_logo_pdf_groesse), ausrichtung: b.brand_logo_ausrichtung || null },
    farben: farben, farben_eigen: Object.values(farben).some(Boolean),
    dokumente: { pdf_hell: b.brand_pdf_light === true },
    kontakt: { firma: t(b.brand_company), untertitel: t(b.brand_tagline), strasse: t(b.brand_address), plz: t(b.brand_plz), ort: t(b.brand_city),
      telefon: t(b.brand_phone), email: t(b.brand_email), website: t(b.brand_website) },
    link: link(ctx, 'verwaltung'),
    hinweis: 'Der Stand deiner Marke. Logo, Farben, Name und Kontakt änderst du in DealPilot (Partner-Cockpit, Verwaltung), dort siehst du auch die Vorschau.'
      + (k.rolle === 'berater' ? ' Die Marke pflegt der Inhaber des Partnerkontos.' : '')
  };
}

/* ── partner_aufgaben ── */
function aufgabeKarte(a, L, titelJe) {
  const kunden = (a.kunden || []).map((kk) => {
    const je = L.je[kk.client_id];
    return { kunden_id: kk.client_id, kunde_nr: je ? je.nr : null, bezeichnung: je ? je.bezeichnung : 'ehemaliger Kunde', status: kk.status,
      status_text: AUFGABE_STATUS[kk.status] || kk.status, grund: kk.grund ? PA().ohneNamen(kk.grund, L.ersatz) : null, erinnert_am: iso(kk.letzte_erinnerung_am),
      offen: ['erledigt', 'abgelehnt', 'widerrufen'].indexOf(kk.status) < 0 };
  }).sort((x, y) => (x.kunde_nr || 999) - (y.kunde_nr || 999));
  const abgeschlossen = a.status === 'abgeschlossen';
  return { aufgabe_id: a.id, titel: a.art === 'rueckmeldung' ? 'Rückmeldung zu ' + (titelJe[a.share_id] || 'einem Stand') : PA().ohneNamen(PA().sauberText(a.titel), L.ersatz),
    text: a.text ? PA().ohneNamen(a.text, L.ersatz) : null, art: a.art, art_text: AUFGABE_ART[a.art] || 'Aufgabe', steuerjahr: a.steuerjahr || null,
    abgeschlossen: abgeschlossen, status_text: abgeschlossen ? 'abgeschlossen' : (kunden.some((x) => x.offen) ? 'läuft' : 'alle Kunden fertig'),
    faellig_am: iso(a.faellig_am), erstellt_am: iso(a.erstellt_am),
    kunden: kunden, offen_bei: kunden.filter((x) => x.offen).length, erledigt_bei: kunden.filter((x) => x.status === 'erledigt').length };
}
async function partner_aufgaben(ctx, a) {
  a = a || {};
  const k = await basis(ctx);
  if (!k) return PA().gesperrt();
  if (!k.rs) return { ok: true, art: 'partner_aufgaben', aufgaben: [], kennzahlen: { laufend: 0, abgeschlossen: 0 }, link: link(ctx, 'aufgaben'), hinweis: 'Noch keine Aufgaben.' };
  const L = await PA().lesen(ctx, k);
  const titelJe = {}; L.staende.forEach((s) => { titelJe[s.share_id] = PA().objektTitel(s); });
  let l = L.aufgaben.map((x) => aufgabeKarte(x, L, titelJe));
  const laufend = l.filter((x) => !x.abgeschlossen).length;
  if (a.nur_offen === true) l = l.filter((x) => !x.abgeschlossen);
  l.sort((x, y) => (x.abgeschlossen === y.abgeschlossen ? (String(y.erstellt_am) < String(x.erstellt_am) ? -1 : 1) : x.abgeschlossen ? 1 : -1));
  return { ok: true, art: 'partner_aufgaben', partner: kopfPartner(k, L.c),
    kennzahlen: { laufend: laufend, abgeschlossen: L.aufgaben.length - laufend, offen_bei_kunden: l.reduce((s, x) => s + (x.abgeschlossen ? 0 : x.offen_bei), 0) },
    aufgaben: l.slice(0, 40), kunden: L.kunden.filter((x) => !x.getrennt_am).map((x) => ({ kunden_id: x.id, kunde_nr: L.je[x.id].nr, bezeichnung: L.je[x.id].bezeichnung, betreut_von_mir: x.darf !== false })),
    link: link(ctx, 'aufgaben'),
    hinweis: PA().HINWEIS_PLATZHALTER + ' Neue Aufgabe: partner_aufgabe_anlegen. Erinnern: partner_aufgabe_erinnern. Abschließen: partner_aufgabe_abschliessen. Löschen nur in DealPilot.' };
}

/* ── partner_meldungen ── */
async function partner_meldungen(ctx, a) {
  a = a || {};
  const k = await basis(ctx);
  if (!k) return PA().gesperrt();
  if (!k.rs) return { ok: true, art: 'partner_meldungen', meldungen: [], kennzahlen: { gesamt: 0, ungelesen: 0 }, link: link(ctx, 'meldungen'), hinweis: 'Noch keine Meldungen.' };
  const L = await PA().lesen(ctx, k);
  const filter = a.nur_ungelesen === true ? 'ungelesen' : 'alle';
  const r = await D.meldungen(k.rs, { filter: filter, seite: 1, je: 30, sort: 'neu' });
  const zeilen = (r && r.meldungen) || [];
  const extra = zeilen.filter((m) => m.kunde && !L.ersatz.some((e) => e[0] === m.kunde)).map((m) => [String(m.kunde), 'ein Kunde']);
  const ersatz = L.ersatz.concat(extra).sort((x, y) => y[0].length - x[0].length);
  const l = zeilen.map((m) => {
    const je = m.client_id ? L.je[m.client_id] : null;
    return { meldung_id: m.id, art: m.art, art_text: MELDUNG_ART[m.art] || 'Meldung', text: m.text ? PA().ohneNamen(PA().sauberText(m.text), ersatz) : null,
      kunde_nr: je ? je.nr : null, kunde_bezeichnung: je ? je.bezeichnung : (m.client_id ? 'ehemaliger Kunde' : null), am: iso(m.erstellt_am), gelesen: !!m.gelesen_am };   /* nicht „kunde“: das hält mcpSchwaerzen für ein Personenfeld */
  });
  const ungelesen = (L.c && L.c.meldungen_ungelesen) || 0;
  return { ok: true, art: 'partner_meldungen', partner: kopfPartner(k, L.c), filter: filter,
    kennzahlen: { gesamt: (r && r.gesamt) || l.length, ungelesen: ungelesen, gezeigt: l.length }, meldungen: l, link: link(ctx, 'meldungen'),
    hinweis: PA().HINWEIS_PLATZHALTER + (ungelesen ? ' Alle als gelesen markieren: partner_meldungen_gelesen.' : '') + ' Löschen nur in DealPilot.' };
}

/* ══ Schreiben ══ */
function fehler(e) { return PA().fehlerErg(e, 'partner_aktion'); }

/* ── partner_kunde_einladen ── */
async function partner_kunde_einladen(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, a.bestaetigt === true);
  if (!k) return PA().gesperrt();
  const name = frei(a.name).slice(0, 120), email = frei(a.email).toLowerCase();
  if (!name || !email) return nichtAusgefuehrt('Für die Einladung brauche ich den Namen und die E-Mail-Adresse der Person, wörtlich vom Nutzer.');
  if (!EMAIL_RX.test(email) || email.length > 254) return nichtAusgefuehrt('Die E-Mail-Adresse sieht nicht gültig aus.');
  const platz = a.platz_mitgeben !== false;
  let c = null;
  if (k.rs) c = await PA().deps().cockpit(k.rs, ctx.userId);
  if (c && (c.kunden || []).some((x) => !x.getrennt_am && String(x.email || '').toLowerCase() === email)) return nichtAusgefuehrt('Diese Person ist schon dein Kunde. Details: partner_cockpit.');
  if (c && einladungsListe(c).some((x) => String(x.email || '').toLowerCase() === email)) return nichtAusgefuehrt('An diese Adresse läuft schon eine Einladung. Stand: partner_einladungen.');
  const freiP = c && c.pool ? c.pool.frei || 0 : 0;
  const test = !!D.istTestadresse(email);
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true,
      vorschau: { adresse: maske(email), kundenplatz_mitgeben: platz, plaetze_frei: freiP, testadresse: test },
      bestaetigungsfrage: 'Soll ich ' + maske(email) + ' als Kunde einladen? DealPilot schickt eine E-Mail in deiner Marke. Hat die Person schon ein Konto, bestätigt sie die Anfrage in ihrer App.'
        + (platz ? (freiP ? ' Sie bekommt einen Kundenplatz, sobald sie bestätigt.' : ' Sie soll einen Kundenplatz bekommen, gerade ist keiner frei. Sie wartet dann, bis du in DealPilot einen Platz dazubuchst.') : ' Ohne Kundenplatz, sie nutzt ihren eigenen Plan.')
        + (test ? ' Das ist eine Testadresse, es geht keine E-Mail raus.' : '') };
  }
  try {
    const r = await D.einladen(k.rs, ctx.userId, { name: name, email: email, platz_mitgeben: platz }, test ? null : PA().deps().basis(ctx));
    const art = r && r.art === 'anfrage' ? 'anfrage' : 'einladung';
    const mail = test ? 'testadresse' : (r && r.mail_gesendet ? 'gesendet' : 'nicht_gesendet');
    const mt = { gesendet: 'Die E-Mail ist raus.', testadresse: 'Testadresse, keine E-Mail verschickt.', nicht_gesendet: 'Die E-Mail ging nicht raus. Die Einladung steht, du siehst sie unter partner_einladungen.' };
    return { ok: true, art: 'partner_aktion', aktion: 'einladung', einladung_id: art === 'anfrage' ? r.anfrage_id : (r && r.invite && r.invite.id), adresse: maske(email),
      kundenplatz_mitgeben: platz, mail: mail,
      hinweis: 'Einladung an ' + maske(email) + ' angelegt. ' + mt[mail] + ' Den Stand siehst du unter partner_einladungen.' };
  } catch (e) {
    const t = { eigenes_konto: 'Das ist dein eigenes Konto.', partnerkonto: 'Dieses Konto ist selbst ein Partnerkonto und kann nicht dein Kunde werden.',
      anderer_partner: 'Diese Person ist schon mit einem anderen Partner verbunden.', schon_verbunden: 'Diese Person ist schon mit dir verbunden.', email_und_name: 'Name und E-Mail fehlen.' };
    const x = fehler(e); if (e && t[e.message]) x.hinweis = t[e.message];
    return x;
  }
}

/* ── partner_einladung_widerrufen ── */
async function partner_einladung_widerrufen(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, false);
  if (!k) return PA().gesperrt();
  if (!k.rs || !UUID.test(String(a.einladung_id || ''))) return nichtGefunden('Diese Einladung gibt es nicht. Nimm einladung_id aus partner_einladungen.');
  const c = await PA().deps().cockpit(k.rs, ctx.userId);
  const x = einladungsListe(c || {}).find((y) => y.id === String(a.einladung_id));
  if (!x) return nichtGefunden('Diese Einladung gibt es nicht mehr oder sie ist schon beantwortet. Stand: partner_einladungen.');
  if (x.typ === 'einladung' && k.rolle !== 'owner') return nichtAusgefuehrt('Einladungen an neue Adressen zieht nur der Inhaber des Partnerkontos zurück.', { status: 403, grund: 'nur_inhaber' });
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true,
      vorschau: { einladung: x.bezeichnung, adresse: maske(x.email), art: ART_EINLADUNG[x.art] },
      bestaetigungsfrage: 'Soll ich ' + x.bezeichnung + ' an ' + maske(x.email) + ' zurückziehen? ' + (x.typ === 'einladung' ? 'Der Link in der E-Mail gilt dann nicht mehr.' : 'Die Anfrage verschwindet aus der App der Person.') };
  }
  try {
    const ok = x.typ === 'einladung' ? await D.einladungWiderrufen(k.rs.id, x.id) : (await D.anfrageZurueckziehen(k.rs, x.id) || {}).ok;
    if (!ok) return nichtAusgefuehrt('Die Einladung war schon beantwortet oder zurückgezogen. Nichts geändert.');
    return { ok: true, art: 'partner_aktion', aktion: 'einladung_zurueckgezogen', einladung_id: x.id, hinweis: x.bezeichnung + ' an ' + maske(x.email) + ' ist zurückgezogen.' };
  } catch (e) { return fehler(e); }
}

/* ── partner_platz_zuweisen ── */
async function partner_platz_zuweisen(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, false);
  if (!k) return PA().gesperrt();
  if (!k.rs) return nichtGefunden(PA().NICHT_GEFUNDEN);
  if (!a.kunden_id && a.kunde_nr == null) return nichtAusgefuehrt('Welcher Kunde? Nimm kunden_id oder kunde_nr aus partner_plaetze oder partner_cockpit.');
  const L = await PA().lesen(ctx, k);
  const x = PA().kundeFinden(L, a);
  if (!x) return nichtGefunden(PA().NICHT_GEFUNDEN);
  const je = L.je[x.id];
  if (x.darf === false) return nichtAusgefuehrt('Diesen Kunden betreut ein anderer Berater. Du kannst ihn nur ansehen.', { status: 403, grund: 'fremder_kunde' });
  if (x.getrennt_am) return nichtAusgefuehrt('Der Kunde ist nicht mehr verbunden.', { status: 409, grund: 'kunde_getrennt' });
  if (x.platz_art === 'eigen') return nichtAusgefuehrt(je.bezeichnung + ' nutzt einen eigenen Plan und braucht keinen Kundenplatz.', { status: 409, grund: 'eigener_plan' });
  if (x.hat_platz) return nichtAusgefuehrt(je.bezeichnung + ' hat schon einen Kundenplatz. Nichts zu tun.', { grund: 'hat_platz' });
  const p = (L.c && L.c.pool) || {};
  const f = p.frei || 0;
  if (!f) return nichtAusgefuehrt('Gerade ist kein Kundenplatz frei. Plätze buchst du in DealPilot (Partner-Cockpit, Verwaltung, Plätze und Abo).', { status: 409, grund: 'kein_freier_platz', link: link(ctx, 'verwaltung') });
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true,
      vorschau: { kunde_bezeichnung: je.bezeichnung, plaetze_frei_vorher: f, plaetze_frei_nachher: f - 1 },
      bestaetigungsfrage: 'Soll ich ' + je.bezeichnung + ' einen freien Kundenplatz geben? Der Kunde nutzt DealPilot dann über dein Partnerkonto. Danach '
        + (f - 1 === 1 ? 'ist noch 1 Platz frei.' : 'sind noch ' + (f - 1) + ' Plätze frei.') + ' Gekauft wird dabei nichts.' };
  }
  try {
    await D.kundeEinstellen(k.rs, x.id);
    await D.platzGeben(k.rs.id, x.id);
    return { ok: true, art: 'partner_aktion', aktion: 'platz', kunden_id: x.id, kunde_nr: je.nr, hinweis: je.bezeichnung + ' hat jetzt einen Kundenplatz. Stand: partner_plaetze.' };
  } catch (e) {
    const t = { eigenes_abo: 'Der Kunde hat ein eigenes bezahltes Abo, er bleibt ohne Platz verbunden.', 'Kein freier Seat im Pool': 'Gerade ist kein Kundenplatz frei. Nichts geändert.' };
    const y = fehler(e); if (e && t[e.message]) y.hinweis = t[e.message];
    return y;
  }
}

/* ── Kunden für Aufgaben auflösen (nur eigene, verbundene) ── */
function kundenAufloesen(L, a) {
  const verbunden = L.kunden.filter((x) => !x.getrennt_am);
  if (a.alle === true) return { liste: verbunden.filter((x) => x.darf !== false), fremd: verbunden.filter((x) => x.darf === false).length, fehlt: 0 };
  const ids = [].concat(Array.isArray(a.kunden_ids) ? a.kunden_ids : []).map(String);
  const nrs = [].concat(Array.isArray(a.kunde_nrs) ? a.kunde_nrs : []).map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n));
  const l = []; let fehlt = 0, fremd = 0;
  ids.forEach((id) => { const x = verbunden.find((y) => y.id === id); if (!x) fehlt++; else if (x.darf === false) fremd++; else if (l.indexOf(x) < 0) l.push(x); });
  nrs.forEach((n) => { const x = verbunden.find((y) => L.je[y.id].nr === n); if (!x) fehlt++; else if (x.darf === false) fremd++; else if (l.indexOf(x) < 0) l.push(x); });
  return { liste: l, fremd: fremd, fehlt: fehlt };
}
function namenListe(l, je) { const n = l.map((x) => je[x.id].bezeichnung); return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]; }

/* ── partner_aufgabe_anlegen ── */
async function partner_aufgabe_anlegen(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, false);
  if (!k) return PA().gesperrt();
  if (!k.rs) return nichtAusgefuehrt('Noch keine Kunden. Eine Aufgabe geht nur an verbundene Kunden.');
  const titel = frei(a.titel).slice(0, 200);
  if (!titel) return nichtAusgefuehrt('Wie heißt die Aufgabe? Bitte einen kurzen Titel, wörtlich vom Nutzer.');
  const art = ['steuerjahr', 'bestand_senden', 'frei'].indexOf(a.art) >= 0 ? a.art : 'frei';
  const sj = art === 'steuerjahr' ? (Number.isFinite(Number(a.steuerjahr)) && Number(a.steuerjahr) >= 2000 ? Math.round(Number(a.steuerjahr)) : new Date().getFullYear() - 1) : null;
  const faellig = a.faellig_am && /^\d{4}-\d{2}-\d{2}$/.test(String(a.faellig_am)) ? String(a.faellig_am) : null;
  if (a.alle !== true && !(Array.isArray(a.kunden_ids) && a.kunden_ids.length) && !(Array.isArray(a.kunde_nrs) && a.kunde_nrs.length)) {
    return nichtAusgefuehrt('An welche Kunden? kunden_ids oder kunde_nrs aus partner_cockpit, oder alle: true für alle eigenen verbundenen Kunden.');
  }
  const L = await PA().lesen(ctx, k);
  const r = kundenAufloesen(L, a);
  if (!r.liste.length) return nichtAusgefuehrt('Keiner der genannten Kunden ist verbunden und von dir betreut.' + (r.fremd ? ' Kunden anderer Berater gehen nicht.' : ''), { grund: 'keine_kunden' });
  const text = frei(a.text).slice(0, 4000);
  const wer = namenListe(r.liste, L.je);
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true,
      vorschau: { titel: PA().ohneNamen(titel, L.ersatz), art: AUFGABE_ART[art], steuerjahr: sj, faellig_am: faellig, an: r.liste.map((x) => L.je[x.id].bezeichnung),
        text: text ? PA().ohneNamen(text, L.ersatz) : null, uebersprungen: r.fehlt + r.fremd },
      bestaetigungsfrage: 'Soll ich die Aufgabe „' + PA().ohneNamen(titel, L.ersatz) + '“ (' + AUFGABE_ART[art] + (sj ? ' ' + sj : '') + ') an ' + wer + ' stellen?'
        + (faellig ? ' Fällig am ' + PA().datumDe(faellig) + '.' : '') + ' Die Kunden sehen sie in DealPilot unter Mein Partner, Aufgaben.'
        + (r.fehlt + r.fremd ? ' ' + (r.fehlt + r.fremd) + ' genannte Kunden lasse ich aus (nicht verbunden oder von einem anderen Berater betreut).' : '') };
  }
  try {
    const x = await D.aufgabeAnlegen(k.rs, ctx.userId, { titel: titel, text: text || undefined, art: art, steuerjahr: sj || undefined, faellig_am: faellig || undefined,
      kunden: r.liste.map((y) => y.id) });
    const n = (x && x.kunden_anzahl) || 0;
    return { ok: true, art: 'partner_aktion', aktion: 'aufgabe', aufgabe_id: x && x.id, kunden_anzahl: n, ohne_freigabe: (x && x.ohne_freigabe) || 0,
      hinweis: 'Aufgabe angelegt, ' + (n === 1 ? '1 Kunde hat sie' : n + ' Kunden haben sie') + ' jetzt in DealPilot.'
        + (x && x.ohne_freigabe ? ' ' + x.ohne_freigabe + (x.ohne_freigabe === 1 ? ' Kunde hat' : ' Kunden haben') + ' die Freigabe widerrufen und bekommen sie nicht.' : '') + ' Stand: partner_aufgaben.' };
  } catch (e) { return fehler(e); }
}

/* ── Aufgabe finden ── */
async function aufgabeFinden(ctx, k, id) {
  if (!k.rs || !UUID.test(String(id || ''))) return null;
  const L = await PA().lesen(ctx, k);
  const au = L.aufgaben.find((x) => x.id === String(id));
  if (!au) return null;
  const titelJe = {}; L.staende.forEach((s) => { titelJe[s.share_id] = PA().objektTitel(s); });
  return { L: L, au: au, karte: aufgabeKarte(au, L, titelJe) };
}

/* ── partner_aufgabe_erinnern ── */
async function partner_aufgabe_erinnern(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, false);
  if (!k) return PA().gesperrt();
  const f = await aufgabeFinden(ctx, k, a.aufgabe_id);
  if (!f) return nichtGefunden('Diese Aufgabe gibt es nicht. Nimm aufgabe_id aus partner_aufgaben.');
  if (f.karte.abgeschlossen) return nichtAusgefuehrt('Die Aufgabe ist abgeschlossen, Erinnern geht nicht mehr.');
  let ziel = f.karte.kunden.filter((x) => x.offen);
  if (a.kunden_id || a.kunde_nr != null) {
    const x = PA().kundeFinden(f.L, a);
    ziel = x ? ziel.filter((y) => y.kunden_id === x.id) : [];
    if (!ziel.length) return nichtAusgefuehrt('Dieser Kunde hat die Aufgabe nicht offen.');
  }
  if (!ziel.length) return nichtAusgefuehrt('Alle Kunden sind mit dieser Aufgabe fertig. Abschließen: partner_aufgabe_abschliessen.');
  const wer = ziel.map((x) => x.bezeichnung).join(', ');
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true, vorschau: { aufgabe: f.karte.titel, an: ziel.map((x) => x.bezeichnung) },
      bestaetigungsfrage: 'Soll ich ' + wer + ' an „' + f.karte.titel + '“ erinnern? Die Erinnerung steht dann bei der Aufgabe in DealPilot. Je Kunde geht das einmal am Tag.' };
  }
  try {
    const one = ziel.length === 1 && (a.kunden_id || a.kunde_nr != null) ? ziel[0].kunden_id : null;
    const r = await D.aufgabeErinnern(k.rs, f.au.id, one);
    const n = (r && r.erinnert) || 0;
    return { ok: true, art: 'partner_aktion', aktion: 'erinnert', aufgabe_id: f.au.id, erinnert: n,
      hinweis: n ? (n === 1 ? '1 Kunde ist erinnert.' : n + ' Kunden sind erinnert.') : 'Heute wurde schon erinnert, morgen geht es wieder. Nichts geändert.' };
  } catch (e) { return fehler(e); }
}

/* ── partner_aufgabe_abschliessen ── */
async function partner_aufgabe_abschliessen(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, false);
  if (!k) return PA().gesperrt();
  const f = await aufgabeFinden(ctx, k, a.aufgabe_id);
  if (!f) return nichtGefunden('Diese Aufgabe gibt es nicht. Nimm aufgabe_id aus partner_aufgaben.');
  if (f.karte.abgeschlossen) return nichtAusgefuehrt('Die Aufgabe ist schon abgeschlossen.');
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true, vorschau: { aufgabe: f.karte.titel, offen_bei: f.karte.offen_bei },
      bestaetigungsfrage: 'Soll ich die Aufgabe „' + f.karte.titel + '“ abschließen?' + (f.karte.offen_bei ? ' ' + f.karte.offen_bei + (f.karte.offen_bei === 1 ? ' Kunde hat' : ' Kunden haben') + ' sie noch offen.' : '')
        + ' Danach läuft die Löschfrist, gelöscht wird sie automatisch.' };
  }
  try {
    await D.aufgabeAbschliessen(k.rs, f.au.id);
    return { ok: true, art: 'partner_aktion', aktion: 'abgeschlossen', aufgabe_id: f.au.id, hinweis: 'Die Aufgabe „' + f.karte.titel + '“ ist abgeschlossen.' };
  } catch (e) { return fehler(e); }
}

/* ── partner_uebergabe_widerrufen ── */
async function partner_uebergabe_widerrufen(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, false);
  if (!k) return PA().gesperrt();
  if (!k.rs || !UUID.test(String(a.uebergabe_id || ''))) return nichtGefunden('Diese Übergabe gibt es nicht. Nimm uebergabe_id aus partner_cockpit (Übergaben).');
  const L = await PA().lesen(ctx, k);
  const u = L.uebergaben.find((x) => x.id === String(a.uebergabe_id));
  if (!u) return nichtGefunden('Diese Übergabe gibt es nicht. Nimm uebergabe_id aus partner_cockpit (Übergaben).');
  if (u.status !== 'gesendet' && u.status !== 'geoeffnet') return nichtAusgefuehrt('Die Übergabe ist schon ' + ({ uebernommen: 'übernommen', widerrufen: 'widerrufen', abgelaufen: 'abgelaufen' }[u.status] || 'beendet') + ', Widerrufen geht nicht mehr.');
  const titel = PA().sauberText(u.adresse || 'Objekt');
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true, vorschau: { objekt: titel, status: u.status, platz_reserviert: !!u.platz_reserviert },
      bestaetigungsfrage: 'Soll ich die Übergabe von ' + titel + ' widerrufen? Der Link in der E-Mail gilt dann nicht mehr.' + (u.platz_reserviert ? ' Der reservierte Kundenplatz wird wieder frei.' : '') };
  }
  try {
    const ok = await D.uebergabeWiderrufen(k.rs.id, u.id);
    if (!ok) return nichtAusgefuehrt('Die Übergabe war schon beendet. Nichts geändert.');
    return { ok: true, art: 'partner_aktion', aktion: 'uebergabe_widerrufen', uebergabe_id: u.id, hinweis: 'Die Übergabe von ' + titel + ' ist widerrufen.' + (u.platz_reserviert ? ' Der Kundenplatz ist wieder frei.' : '') };
  } catch (e) { return fehler(e); }
}

/* ── partner_meldungen_gelesen ── */
async function partner_meldungen_gelesen(ctx, a) {
  a = a || {};
  const k = await PA().kontext(ctx, false);
  if (!k) return PA().gesperrt();
  if (!k.rs) return nichtAusgefuehrt('Keine ungelesenen Meldungen.');
  const c = await PA().deps().cockpit(k.rs, ctx.userId);
  const n = (c && c.meldungen_ungelesen) || 0;
  if (!n) return nichtAusgefuehrt('Keine ungelesenen Meldungen. Nichts zu tun.');
  const soll = a.anzahl == null ? null : Math.round(Number(a.anzahl));
  if (soll != null && soll !== n) return nichtAusgefuehrt('Inzwischen sind es ' + n + ' ungelesene Meldungen statt ' + soll + '. Lies sie zuerst mit partner_meldungen, dann noch einmal.', { grund: 'anzahl_geaendert', ungelesen: n });
  if (a.bestaetigt !== true) {
    return { ok: false, art: 'partner_aktion', rueckfrage: true, nicht_ausgefuehrt: true, vorschau: { ungelesen: n },
      bestaetigungsfrage: 'Soll ich ' + (n === 1 ? 'die ungelesene Meldung' : 'alle ' + n + ' ungelesenen Meldungen') + ' als gelesen markieren?' };
  }
  try {
    await D.meldungenGelesen(k.rs);
    return { ok: true, art: 'partner_aktion', aktion: 'gelesen', anzahl: n, hinweis: (n === 1 ? '1 Meldung ist' : n + ' Meldungen sind') + ' als gelesen markiert.' };
  } catch (e) { return fehler(e); }
}

/* ── Markdown ── */
const ARTEN = { partner_einladungen: true, partner_plaetze: true, partner_marke: true, partner_aufgaben: true, partner_meldungen: true };
function zelle(s) { return String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' '); }
function tab(kopf, zeilen) { return '| ' + kopf.join(' | ') + ' |\n|' + kopf.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n'); }
function markdown(e) {
  if (!e || e.ok === false) return (e && (e.hinweis || e.bestaetigungsfrage)) || 'Nichts gefunden.';
  const d = (x) => PA().datumDe(x);
  const t = [];
  if (e.art === 'partner_einladungen') {
    t.push('## Einladungen');
    t.push(e.einladungen.length ? tab(['Einladung', 'Art', 'Adresse', 'Seit', 'Gilt bis'], e.einladungen.map((x) => [x.bezeichnung, x.art_text, x.adresse, d(x.eingeladen_am), x.gueltig_bis ? d(x.gueltig_bis) : ''])) : 'Keine offenen Einladungen.');
  } else if (e.art === 'partner_plaetze') {
    const p = e.kundenplaetze || {}, tp = e.teamplaetze || {};
    t.push('## Plätze und Team');
    t.push(tab(['Kundenplätze', 'Wert'], [['gekauft', p.gekauft], ['belegt', p.zugewiesen], ['für Übergaben reserviert', p.reserviert], ['frei', p.frei],
      ['Abrechnung', p.abrechnung || 'nicht hinterlegt'], ['läuft bis', p.laeuft_bis ? d(p.laeuft_bis) : 'nicht hinterlegt']]));
    t.push('Mit Platz: ' + (e.kunden_mit_platz.map((x) => x.bezeichnung).join(', ') || 'niemand') + '. Warten auf einen Platz: ' + (e.kunden_warten.map((x) => x.bezeichnung).join(', ') || 'niemand') + '. Eigener Plan: ' + e.kunden_eigener_plan + '.');
    t.push(tab(['Teamplätze', 'Wert'], [['gesamt', tp.plaetze], ['belegt', tp.belegt], ['frei', tp.frei], ['offene Einladungen', tp.einladungen_offen]]));
    if ((e.team || []).length) t.push('**Team**\n' + e.team.map((m) => '- ' + m.bezeichnung + (m.ich ? ' (du)' : '') + ': ' + m.kunden + (m.kunden === 1 ? ' Kunde' : ' Kunden')).join('\n'));
  } else if (e.art === 'partner_marke') {
    const m = e.marke || {}, l = e.logo || {}, f = e.farben || {}, k = e.kontakt || {};
    t.push('## Marke' + (m.name ? ': ' + m.name : ''));
    t.push(tab(['', 'Stand'], [['Whitelabel', m.whitelabel ? 'an' : 'aus'], ['Logo', l.hell ? 'hinterlegt' + (l.dunkel ? ', mit Fassung für dunklen Grund' : '') : 'kein Logo'],
      ['Darstellung', l.darstellung || 'Vorgabe'], ['Akzentfarbe', f.akzent || 'DealPilot-Gold'], ['Mailfarbe', f.mail || 'wie Akzent'], ['Dokumente', e.dokumente && e.dokumente.pdf_hell ? 'hell' : 'dunkel']]));
    const kon = [k.firma, k.untertitel, [k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '), k.telefon, k.email, k.website].filter(Boolean);
    t.push('Kontakt: ' + (kon.join(' · ') || 'nicht hinterlegt'));
  } else if (e.art === 'partner_aufgaben') {
    t.push('## Aufgaben');
    t.push(e.aufgaben.length ? tab(['Aufgabe', 'Art', 'Stand', 'Kunden', 'Fällig'], e.aufgaben.map((x) => [x.titel, x.art_text + (x.steuerjahr && String(x.titel).indexOf(String(x.steuerjahr)) < 0 ? ' ' + x.steuerjahr : ''), x.status_text,
      x.kunden.map((y) => y.bezeichnung + ' ' + y.status_text).join(', '), x.faellig_am ? d(x.faellig_am) : ''])) : 'Keine Aufgaben.');
  } else if (e.art === 'partner_meldungen') {
    t.push('## Meldungen' + (e.kennzahlen && e.kennzahlen.ungelesen ? ' (' + e.kennzahlen.ungelesen + ' ungelesen)' : ''));
    t.push(e.meldungen.length ? e.meldungen.map((m) => '- ' + d(m.am) + ' · ' + m.art_text + (m.kunde_bezeichnung ? ' · ' + m.kunde_bezeichnung : '') + (m.text ? ': ' + m.text : '') + (m.gelesen ? '' : ' (neu)')).join('\n') : 'Keine Meldungen.');
  }
  if (e.link) t.push('[In DealPilot öffnen](' + e.link + ')');
  return t.join('\n\n');
}

/* ── Werkzeuge ── */
const LESEN = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const SCHREIBEN = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const KUNDE_PARAM = {
  kunden_id: { type: 'string', description: 'kunden_id aus partner_cockpit oder partner_plaetze (bevorzugt)' },
  kunde_nr: { type: 'integer', minimum: 1, description: 'Die Zahl aus „Kunde 3“, nur wenn keine kunden_id vorliegt' }
};
const WERKZEUGE = [
  { name: 'partner_einladungen', stufe: 'lesen', fn: partner_einladungen, titel: 'Partner: Einladungen', annotations: LESEN,
    beschreibung: 'Offene Einladungen des Partner-Portals mit Ansicht: Einladungen an neue E-Mail-Adressen und Anfragen an bestehende Konten (per E-Mail oder Verbindungscode), '
      + 'mit Datum, Gültigkeit und ob ein Kundenplatz mitgeht. Adressen nur gekürzt, Namen bleiben in DealPilot. Nur mit Partner-Paket. '
      + 'Wann nehmen: „wen habe ich eingeladen?“, „hat Kunde X die Einladung schon angenommen?“, vor partner_einladung_widerrufen (liefert einladung_id). '
      + 'Wann nicht: verbundene Kunden (partner_cockpit), neue Einladung (partner_kunde_einladen).',
    parameter: { type: 'object', additionalProperties: false, properties: {} } },
  { name: 'partner_plaetze', stufe: 'lesen', fn: partner_plaetze, titel: 'Partner: Plätze und Team', annotations: LESEN,
    beschreibung: 'Kundenplätze und Teamplätze des Partner-Portals mit Ansicht: gekauft, belegt, für Übergaben reserviert, frei, Abrechnungsweise und Laufzeit, '
      + 'welcher Kunde einen Platz hat und wer auf einen wartet, dazu das Team (Inhaber, Berater 1, Berater 2 mit Zahl der Kunden). Ohne Preise, Namen bleiben in DealPilot. '
      + 'Wann nehmen: „wie viele Plätze habe ich frei?“, „wer wartet auf einen Platz?“, „wie viele Teamplätze habe ich?“, vor partner_platz_zuweisen. '
      + 'Wann nicht: Plätze kaufen oder kündigen (nur in DealPilot, link), Preise (pakete_und_preise).',
    parameter: { type: 'object', additionalProperties: false, properties: {} } },
  { name: 'partner_marke', stufe: 'lesen', fn: partner_marke, titel: 'Partner: Marke und Whitelabel', annotations: LESEN,
    beschreibung: 'Stand der eigenen Marke im Partner-Portal mit Ansicht: Whitelabel an oder aus, Name, Logo hinterlegt (hell und dunkel), Darstellung, Akzent- und Mailfarbe, '
      + 'Dokumente hell oder dunkel, Kontaktdaten für E-Mails und Dokumente. Nur lesen. Wann nehmen: „ist mein Whitelabel an?“, „welche Farbe hat meine Marke?“, '
      + '„sehen meine Kunden mein Logo?“. Wann nicht: Logo oder Farben ändern (nur in DealPilot, link).',
    parameter: { type: 'object', additionalProperties: false, properties: {} } },
  { name: 'partner_aufgaben', stufe: 'lesen', fn: partner_aufgaben, titel: 'Partner: Aufgaben', annotations: LESEN,
    beschreibung: 'Alle Aufgaben des Partners an seine Kunden mit Ansicht (z. B. Steuerjahr anfordern, Bestand senden, Rückmeldung zu Anmerkungen), je Kunde mit Stand '
      + '(offen, gesehen, in Arbeit, erledigt, abgelehnt) und letzter Erinnerung. Kunden heißen Kunde 1, Kunde 2. Wann nehmen: „welche Aufgaben laufen noch?“, '
      + '„hat Kunde 2 das Steuerjahr geschickt?“, vor partner_aufgabe_erinnern oder partner_aufgabe_abschliessen (liefert aufgabe_id). Wann nicht: Aufgaben eines einzelnen Kunden samt Ständen (partner_kunde).',
    parameter: { type: 'object', additionalProperties: false, properties: {
      nur_offen: { type: 'boolean', description: 'true: nur laufende Aufgaben, ohne abgeschlossene' } } } },
  { name: 'partner_meldungen', stufe: 'lesen', fn: partner_meldungen, titel: 'Partner: Meldungen', annotations: LESEN,
    beschreibung: 'Meldungen des Partner-Portals mit Ansicht, neueste zuerst: Anfrage angenommen oder abgelehnt, Freigabe geändert oder widerrufen, Antwort auf eine Anmerkung, '
      + 'Verbindung getrennt, Fristen. Kunden heißen Kunde 1, Kunde 2. Wann nehmen: „was ist bei meinen Kunden passiert?“, „gibt es neue Meldungen?“. '
      + 'Wann nicht: offene Aufgaben (partner_aufgaben), Überblick (partner_cockpit).',
    parameter: { type: 'object', additionalProperties: false, properties: {
      nur_ungelesen: { type: 'boolean', description: 'true: nur ungelesene Meldungen' } } } },
  { name: 'partner_kunde_einladen', stufe: 'schreiben', fn: partner_kunde_einladen, titel: 'Partner: Kunden einladen',
    annotations: Object.assign({}, SCHREIBEN, { openWorldHint: true }),
    beschreibung: 'Lädt eine Person als Kunden ins Partner-Portal ein wie im Reiter Einladen der App: DealPilot schickt eine E-Mail in der Marke des Partners. Hat die Person schon ein Konto, '
      + 'bestätigt sie die Anfrage in ihrer App. Optional ohne Kundenplatz (eigener Plan). Erster Aufruf nur Rückfrage, eingeladen erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: „lade meinen Mandanten ein“, „schick eine Einladung an diese Adresse“. Wann nicht: Objekt mitschicken (partner_objekt_uebergeben), Teammitglieder einladen (nur in DealPilot), ohne Ja des Nutzers.',
    parameter: { type: 'object', additionalProperties: false, required: ['name', 'email'], properties: {
      name: { type: 'string', maxLength: 120, description: 'Name der Person für die Anrede, wörtlich vom Nutzer' },
      email: { type: 'string', maxLength: 254, description: 'E-Mail-Adresse der Person, wörtlich vom Nutzer' },
      platz_mitgeben: { type: 'boolean', description: 'false: ohne Kundenplatz, die Person nutzt ihren eigenen Plan. Vorgabe true' } } } },
  { name: 'partner_einladung_widerrufen', stufe: 'schreiben', fn: partner_einladung_widerrufen, titel: 'Partner: Einladung zurückziehen', annotations: SCHREIBEN,
    beschreibung: 'Zieht eine offene Einladung oder Anfrage zurück wie in der App (Kunden & Plätze). Der Link in der E-Mail gilt danach nicht mehr. Einladungen an neue Adressen nur als Inhaber. '
      + 'Erster Aufruf nur Rückfrage, zurückgezogen erst mit naechster_aufruf nach dem Ja. Wann nehmen: „zieh die Einladung an Einladung 2 zurück“, „die Einladung hat sich erledigt“. '
      + 'Wann nicht: verbundene Kunden trennen (nur in DealPilot), ohne einladung_id aus partner_einladungen.',
    parameter: { type: 'object', additionalProperties: false, required: ['einladung_id'], properties: {
      einladung_id: { type: 'string', description: 'einladung_id aus partner_einladungen' } } } },
  { name: 'partner_platz_zuweisen', stufe: 'schreiben', fn: partner_platz_zuweisen, titel: 'Partner: Kundenplatz geben', annotations: SCHREIBEN,
    beschreibung: 'Gibt einem verbundenen Kunden einen FREIEN Kundenplatz aus dem eigenen Bestand, wie „Platz geben“ in der App. Kauft nichts: ist kein Platz frei, kommt nur der Weg in DealPilot. '
      + 'Erster Aufruf nur Rückfrage, vergeben erst mit naechster_aufruf nach dem Ja. Wann nehmen: „gib Kunde 3 einen Platz“, „Kunde 2 wartet auf einen Platz“. '
      + 'Wann nicht: Plätze kaufen, entziehen oder kündigen (nur in DealPilot), Kunden mit eigenem Plan, ohne Ja des Nutzers.',
    parameter: { type: 'object', additionalProperties: false, properties: Object.assign({}, KUNDE_PARAM) } },
  { name: 'partner_aufgabe_anlegen', stufe: 'schreiben', fn: partner_aufgabe_anlegen, titel: 'Partner: Aufgabe an Kunden', annotations: SCHREIBEN,
    beschreibung: 'Stellt eigenen, verbundenen Kunden eine Aufgabe wie im Reiter Aufgaben der App: frei, Steuerjahr anfordern oder Bestand senden, optional mit Text und Fälligkeit. '
      + 'Kunden mit widerrufener Freigabe bekommen sie nicht. Erster Aufruf nur Rückfrage, angelegt erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: „fordere bei allen Kunden das Steuerjahr 2025 an“, „bitte Kunde 2, seinen Bestand zu senden“. Wann nicht: Anmerkung an einem Stand (partner_anmerkung_schreiben), ohne Ja des Nutzers.',
    parameter: { type: 'object', additionalProperties: false, required: ['titel'], properties: {
      titel: { type: 'string', maxLength: 200, description: 'Kurzer Titel, wörtlich vom Nutzer' },
      text: { type: 'string', maxLength: 4000, description: 'Optional: Erläuterung an die Kunden, wörtlich vom Nutzer' },
      art: { type: 'string', enum: ['frei', 'steuerjahr', 'bestand_senden'], description: 'frei (Vorgabe), steuerjahr (Steuerjahr anfordern) oder bestand_senden' },
      steuerjahr: { type: 'integer', minimum: 2000, maximum: 2100, description: 'Nur bei art steuerjahr, Vorgabe das Vorjahr' },
      faellig_am: { type: 'string', description: 'Optional: Fälligkeit als JJJJ-MM-TT' },
      kunden_ids: { type: 'array', items: { type: 'string' }, maxItems: 200, description: 'kunden_id der Kunden aus partner_cockpit' },
      kunde_nrs: { type: 'array', items: { type: 'integer', minimum: 1 }, maxItems: 200, description: 'Zahlen aus „Kunde 1“, „Kunde 3“, wenn keine kunden_id vorliegt' },
      alle: { type: 'boolean', description: 'true: an alle eigenen verbundenen Kunden' } } } },
  { name: 'partner_aufgabe_erinnern', stufe: 'schreiben', fn: partner_aufgabe_erinnern, titel: 'Partner: an Aufgabe erinnern', annotations: SCHREIBEN,
    beschreibung: 'Erinnert Kunden an eine offene Aufgabe wie „Erinnern“ in der App (je Kunde einmal am Tag), alle mit offenem Stand oder einen bestimmten Kunden. '
      + 'Erster Aufruf nur Rückfrage, erinnert erst mit naechster_aufruf nach dem Ja. Wann nehmen: „erinner Kunde 2 an das Steuerjahr“, „erinner alle, die noch nicht geliefert haben“. '
      + 'Wann nicht: abgeschlossene Aufgaben, ohne aufgabe_id aus partner_aufgaben.',
    parameter: { type: 'object', additionalProperties: false, required: ['aufgabe_id'], properties: Object.assign({
      aufgabe_id: { type: 'string', description: 'aufgabe_id aus partner_aufgaben' } }, KUNDE_PARAM) } },
  { name: 'partner_aufgabe_abschliessen', stufe: 'schreiben', fn: partner_aufgabe_abschliessen, titel: 'Partner: Aufgabe abschließen', annotations: SCHREIBEN,
    beschreibung: 'Schließt eine Aufgabe ab wie in der App. Danach läuft die Löschfrist. Erster Aufruf nur Rückfrage, abgeschlossen erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: „die Steuerjahr-Aufgabe ist erledigt, schließ sie ab“. Wann nicht: löschen (nur in DealPilot), ohne aufgabe_id aus partner_aufgaben.',
    parameter: { type: 'object', additionalProperties: false, required: ['aufgabe_id'], properties: {
      aufgabe_id: { type: 'string', description: 'aufgabe_id aus partner_aufgaben' } } } },
  { name: 'partner_uebergabe_widerrufen', stufe: 'schreiben', fn: partner_uebergabe_widerrufen, titel: 'Partner: Übergabe widerrufen', annotations: SCHREIBEN,
    beschreibung: 'Widerruft eine laufende Übergabe eines eigenen Objekts (gesendet oder geöffnet) wie in der App: der Link in der E-Mail gilt nicht mehr, ein reservierter Kundenplatz wird wieder frei. '
      + 'Erster Aufruf nur Rückfrage, widerrufen erst mit naechster_aufruf nach dem Ja. Wann nehmen: „widerruf die Übergabe an Kunde 2“, „die Übergabe war falsch“. '
      + 'Wann nicht: schon übernommene Objekte, ohne uebergabe_id aus partner_cockpit.',
    parameter: { type: 'object', additionalProperties: false, required: ['uebergabe_id'], properties: {
      uebergabe_id: { type: 'string', description: 'uebergabe_id aus partner_cockpit (Übergaben) bzw. partner_kunde' } } } },
  { name: 'partner_meldungen_gelesen', stufe: 'schreiben', fn: partner_meldungen_gelesen, titel: 'Partner: Meldungen gelesen', annotations: Object.assign({}, SCHREIBEN, { idempotentHint: true }),
    beschreibung: 'Markiert alle ungelesenen Meldungen des Partner-Portals als gelesen wie „Alle gelesen“ in der App. Erster Aufruf nur Rückfrage mit der Zahl, markiert erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: „markier die Meldungen als gelesen“. Wann nicht: Meldungen lesen (partner_meldungen), löschen (nur in DealPilot).',
    parameter: { type: 'object', additionalProperties: false, properties: {
      anzahl: { type: 'integer', minimum: 0, description: 'Optional: Zahl der ungelesenen Meldungen aus partner_meldungen. Weicht sie ab, wird nichts markiert' } } } }
];
const NAMEN = WERKZEUGE.map((w) => w.name);
const SCHREIBENDE = WERKZEUGE.filter((w) => w.stufe === 'schreiben').map((w) => w.name);
const WERKZEUGE_MIT_ANSICHT = WERKZEUGE.filter((w) => w.stufe === 'lesen').map((w) => w.name);

module.exports = { WERKZEUGE, NAMEN, SCHREIBENDE, WERKZEUGE_MIT_ANSICHT, ARTEN, markdown, maske, einladungsListe,
  partner_einladungen, partner_plaetze, partner_marke, partner_aufgaben, partner_meldungen,
  partner_kunde_einladen, partner_einladung_widerrufen, partner_platz_zuweisen, partner_aufgabe_anlegen, partner_aufgabe_erinnern,
  partner_aufgabe_abschliessen, partner_uebergabe_widerrufen, partner_meldungen_gelesen, _setzeDeps };
