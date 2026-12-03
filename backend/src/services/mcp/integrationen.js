'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/integrationen.js — v5990 · DealPilot für Claude: Integrationen einrichten
 *
 * Marcels Auftrag zum Ausbau des Claude-Connectors, Abschnitte 9 und 11 („Integrationen einrichten“, „sichere
 * Zugangsdaten“): „Richte mir den Makler-Hub ein“ soll in Claude funktionieren.
 *
 * Drei Werkzeuge, registriert über EINE Zeile in services/mcpWerkzeuge.js (EIGENE):
 *   integrationen_status     lesen      je Integration verbunden / nicht verbunden / fehlerhaft, was fehlt, nächster
 *                                       Schritt, Link in DealPilot. Liest nur die vorhandenen Tabellen und Dienste.
 *   integration_einrichten   lesen      führt durch EINE Integration: Status, Schritte (erledigt oder nicht), für alles
 *                                       mit Anmeldung, Zustimmung oder Zugangsdaten ein Link auf die vorhandene Seite in
 *                                       DealPilot, danach ein echter Verbindungstest (Hub-Werkzeugliste, ViVi /accounts,
 *                                       Telegram-Webhook) mit Ergebnis.
 *   integration_trennen      schreiben  Makler-Hub-Verknüpfung widerrufen (wie Einstellungen „Trennen“, neu verbinden geht
 *                                       jederzeit) bzw. Telegram stilllegen und wieder einschalten (nichts gelöscht).
 *                                       Nur mit bestaetigt:true nach der Rückfrage. Löschen gibt es nicht.
 *
 * ZUGANGSDATEN (Marcel: „sichere Zugangsdaten“): kein Werkzeug nimmt ein Token, Passwort oder Secret als Argument an
 * (die Schemas haben additionalProperties:false und kein solches Feld), und keine Ausgabe nennt eines, auch nicht die
 * letzten vier Zeichen (providerCredentialsService.getMeta liefert hint, er wird hier verworfen): nur „gesetzt“ bzw.
 * „fehlt“. Eingetragen werden Zugangsdaten in den VORHANDENEN Masken der App (gemessen 03.12.2026, alle in
 * Einstellungen › Konto, alle über providerCredentialsService, AES im credentialVault):
 *     ViVi-Token             js/vivi.js verbindungKarte        PUT /vivi/verbindung        Anbieter 'vivi'
 *     Telegram-Bot-Token     js/telegram-panel.js              PUT /telegram/bot           Anbieter 'telegram'
 *     ImmoMetrica-Token      js/provider-keys.js               PUT /immometrica/credentials Anbieter 'immometrica'
 *   Eine neue Maske war deshalb nicht nötig.
 *
 * LINKS sind an das Konto gebunden: ?zu=einstellungen&tab=account&feld=<Element>&konto=<12 Zeichen SHA-256 der
 * Nutzer-ID>. js/sprung.js öffnet die Stelle nur, wenn das angemeldete Konto dazu passt, sonst ein Hinweis. Der Link
 * trägt keine Berechtigung (ohne Anmeldung öffnet er nur die Anmeldung), die Kennung verrät die Nutzer-ID nicht.
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');

/* ── Abhängigkeiten (im Prüfer ersetzbar: tools/mcp-integrationen-pruefen.mjs) ── */
const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  plan: (uid) => require('../subscriptionService').getEffectivePlan(uid),
  geheimnis: async (uid, anbieter) => {
    const m = await require('../providerCredentialsService').getMeta(uid, anbieter);
    return { gesetzt: !!(m && m.exists), seit: m && m.updatedAt ? m.updatedAt : null };   /* hint bewusst verworfen */
  },
  hubBereit: () => require('../maklerHubService').bereit(),
  hubVerbunden: (uid) => require('../maklerHubService').verbunden(uid),
  hubTrennen: (uid) => require('../maklerHubService').trennenFuerNutzer(uid, null),
  hubMcp: (uid, frisch) => require('../mcpHub').stand(uid, frisch ? { frisch: true } : {}),
  hubMcpBereit: () => require('../mcpHub').bereit(),
  viviDarf: (uid) => require('../vivi/viviZugang').darf({ id: uid }),
  viviProbe: (uid) => require('../vivi/viviDienst').probe(uid),
  apiSchluessel: (uid) => require('../apiKeyService').listForUser(uid),
  flowLinien: (uid, plan) => require('../zusatzService').flowLinienHerkunft(uid, plan),
  mcpZugaenge: (uid) => require('../mcpZugang').liste(uid)
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : null; }

/* ── Links ── */
function kontoKurz(userId) { return crypto.createHash('sha256').update(String(userId)).digest('hex').slice(0, 12); }
function appLink(ctx, werte) {
  const q = new URLSearchParams(Object.assign({}, werte, { konto: kontoKurz(ctx.userId) }));
  return String(ctx.basis || 'https://app.dealpilot.immo').replace(/\/+$/, '') + '/?' + q.toString();
}
function einstellungen(ctx, tab, feld) { const w = { zu: 'einstellungen', tab: tab }; if (feld) w.feld = feld; return appLink(ctx, w); }
const PREISE = 'https://dealpilot.immo/preise.html';
/** Startseite des Hubs: Ursprung der ersten https-Rücksprungadresse, sonst der MCP-Adresse, sonst die Vorgabe. */
function hubSeite() {
  const kand = String(process.env.MAKLERHUB_REDIRECT_URIS || '').split(',').map((s) => s.trim()).filter((s) => /^https:\/\//.test(s));
  kand.push(String(process.env.MAKLERHUB_MCP_URL || '').trim(), 'https://makler-hub.junker-immobilien.io/');
  for (const k of kand) { try { if (k) return new URL(k).origin + '/'; } catch (e) { /* nächste */ } }
  return 'https://makler-hub.junker-immobilien.io/';
}

/* ── Bausteine ── */
const ARTEN = {
  makler_hub: 'Makler-Hub',
  vivi: 'ViVi (Objektverwaltung)',
  telegram: 'Telegram-Bot',
  api_flow: 'API-Schlüssel und Flow-Linien',
  immometrica: 'ImmoMetrica',
  claude: 'Claude-Connector',
  abo: 'Abo und Paket'
};
const STAND = { verbunden: 'verbunden', nicht: 'nicht_verbunden', fehler: 'fehlerhaft', paket: 'nicht_im_paket', server: 'nicht_eingerichtet' };
function _tag(d) { if (!d) return null; try { return new Date(d).toISOString().slice(0, 10); } catch (e) { return null; } }
function _art(roh) {
  const s = String(roh || '').toLowerCase().replace(/[^a-z]/g, '');
  if (/makler|hub/.test(s)) return 'makler_hub';
  if (/vivi/.test(s)) return 'vivi';
  if (/telegram|bot/.test(s)) return 'telegram';
  if (/api|flow|schluessel|key/.test(s)) return 'api_flow';
  if (/immometrica/.test(s)) return 'immometrica';
  if (/claude|connector|mcp/.test(s)) return 'claude';
  if (/abo|plan|paket|stripe/.test(s)) return 'abo';
  return null;
}

/* Jede Prüfung gibt { art, name, stand, details, fehlt[], naechster_schritt, link } - nie ein Geheimnis. */
async function _hub(ctx, k, test) {
  const d = deps();
  const r = { art: 'makler_hub', name: ARTEN.makler_hub, details: {}, fehlt: [] };
  const imPaket = !!(k.plan && k.plan.plan_features && k.plan.plan_features.makler_hub === true) || k.admin;
  r.details.im_paket = imPaket;
  if (!d.hubBereit()) {
    return Object.assign(r, { stand: STAND.server, fehlt: ['Anbindung auf diesem DealPilot-Server'],
      naechster_schritt: 'Die Anbindung an den Makler-Hub ist auf diesem Server nicht eingerichtet. Das richtet DealPilot ein, nicht du (Kontakt info@dealpilot.immo).', link: null });
  }
  let v = null; try { v = await d.hubVerbunden(ctx.userId); } catch (e) { v = null; }
  r.details.verknuepft = !!v;
  if (v) { r.details.verknuepft_seit = _tag(v.created_at); r.details.zuletzt_genutzt = _tag(v.last_used_at); }
  if (!imPaket) {
    r.fehlt.push('Paket mit Makler-Hub');
    return Object.assign(r, { stand: v ? STAND.fehler : STAND.paket,
      naechster_schritt: 'Dein Paket enthält den Makler-Hub nicht. Gebucht wird er mit dem Paket „Partner Makler“ in DealPilot (Einstellungen › Paket) oder auf der Preisseite.',
      link: einstellungen(ctx, 'plan'), link_preise: PREISE });
  }
  if (!v) {
    r.fehlt.push('Verknüpfung im Hub mit „Mit DealPilot anmelden“ (Inhaberkonto)');
    return Object.assign(r, { stand: STAND.nicht,
      naechster_schritt: 'Öffne den Makler-Hub und melde dich dort mit „Mit DealPilot anmelden“ an (mit genau diesem DealPilot-Konto). DealPilot fragt dich nach der Zustimmung, danach ist die Verknüpfung da. Zugangsdaten gibst du nur auf diesen Seiten ein, nie im Chat.',
      link: hubSeite() });
  }
  /* verknüpft: der Connector-Teil (Hub-Werkzeuge in Claude) */
  if (d.hubMcpBereit()) {
    let s = null; try { s = await d.hubMcp(ctx.userId, !!test); } catch (e) { s = { stand: 'fehler' }; }
    r.details.hub_werkzeuge_in_claude = s.stand === 'ok' ? (s.tools || []).length : 0;
    if (s.produkt && s.produkt.name) r.details.hub_name = s.produkt.name;
    if (s.stand === 'ok') return Object.assign(r, { stand: STAND.verbunden, naechster_schritt: (s.tools || []).length
      ? 'Verbunden. Die Hub-Werkzeuge (Vorsilbe hub_) stehen in Claude bereit. Fehlen sie noch, den Connector in Claude einmal neu laden.'
      : 'Verbunden. Der Hub liefert für dein Paket dort gerade keine Werkzeuge.', link: hubSeite() });
    if (s.stand === 'nicht_verknuepft') {
      r.fehlt.push('Firma im Hub zur Verknüpfung');
      return Object.assign(r, { stand: STAND.fehler, naechster_schritt: 'DealPilot kennt die Verknüpfung, der Hub findet dazu aber kein Konto. Im Hub einmal abmelden und erneut mit „Mit DealPilot anmelden“ verbinden.', link: hubSeite() });
    }
    return Object.assign(r, { stand: STAND.fehler, naechster_schritt: 'Die Verknüpfung steht, aber der Hub antwortet gerade nicht. Später noch einmal prüfen. Die DealPilot-Werkzeuge gehen weiter.', link: hubSeite() });
  }
  return Object.assign(r, { stand: STAND.verbunden, naechster_schritt: 'Verknüpft. Die Hub-Werkzeuge in Claude sind auf diesem Server noch nicht freigeschaltet, im Hub selbst kannst du arbeiten.', link: hubSeite() });
}

async function _vivi(ctx, k, test) {
  const d = deps();
  const r = { art: 'vivi', name: ARTEN.vivi, details: {}, fehlt: [] };
  let darf = false; try { darf = await d.viviDarf(ctx.userId); } catch (e) { darf = false; }
  const g = await d.geheimnis(ctx.userId, 'vivi');
  r.details.zugangsdaten = g.gesetzt ? 'gesetzt' : 'fehlt';
  if (g.gesetzt) r.details.gesetzt_am = _tag(g.seit);
  if (!darf) {
    r.fehlt.push('Paket ab Investor');
    return Object.assign(r, { stand: STAND.paket, naechster_schritt: 'Die ViVi-Anbindung ist ab dem Paket Investor enthalten.', link: einstellungen(ctx, 'plan'), link_preise: PREISE });
  }
  const link = einstellungen(ctx, 'account', 'pk-vivi-host');
  if (!g.gesetzt) {
    r.fehlt.push('API-Token aus ViVi');
    return Object.assign(r, { stand: STAND.nicht, link: link,
      naechster_schritt: 'Den API-Token beantragst du in ViVi unter Einstellungen, Integrationen, API-Zugang. Eingetragen wird er in DealPilot unter Einstellungen › Konto › ViVi (Link). Er wird dort verschlüsselt gespeichert. Den Token bitte nie in den Chat schreiben.' });
  }
  if (!test) return Object.assign(r, { stand: STAND.verbunden, link: link, naechster_schritt: 'Token gespeichert. Mit integration_einrichten (art vivi) prüft DealPilot die Verbindung bei ViVi.' });
  try {
    const p = await d.viviProbe(ctx.userId);
    r.details.test = 'ok';
    r.details.konten_in_vivi = (p.accounts || []).length;
    return Object.assign(r, { stand: STAND.verbunden, link: link, naechster_schritt: 'Verbunden, ViVi hat geantwortet. Objekte verknüpfst du in DealPilot im Objekt (Leiste ViVi).' });
  } catch (e) {
    r.details.test = 'fehlgeschlagen';
    r.details.test_grund = e && (e.status === 502 || e.code === 'nicht_berechtigt') ? 'ViVi lehnt den Token ab' : (e && e.status === 429 ? 'zu viele Anfragen, gleich noch einmal' : 'ViVi nicht erreichbar');
    r.fehlt.push('gültiger Token');
    return Object.assign(r, { stand: STAND.fehler, link: link, naechster_schritt: 'Der Test bei ViVi ist fehlgeschlagen (' + r.details.test_grund + '). Den Token in ViVi prüfen und in DealPilot unter Einstellungen › Konto › ViVi neu eintragen.' });
  }
}

async function _telegram(ctx) {
  const d = deps();
  const r = { art: 'telegram', name: ARTEN.telegram, details: {}, fehlt: [] };
  const link = einstellungen(ctx, 'account', 'dp-telegram-host');
  let bot = null, chats = [];
  try { bot = (await d.query('SELECT webhook_gesetzt, letzter_fehler, aktiv, einwilligung_am FROM telegram_bots WHERE user_id = $1', [ctx.userId])).rows[0] || null; } catch (e) { bot = null; }
  try { chats = (await d.query('SELECT aktiv FROM telegram_links WHERE user_id = $1 AND bestaetigt_am IS NOT NULL', [ctx.userId])).rows; } catch (e) { chats = []; }
  const g = await d.geheimnis(ctx.userId, 'telegram');
  r.details.bot_token = g.gesetzt ? 'gesetzt' : 'fehlt';
  r.details.einwilligung = bot && bot.einwilligung_am ? 'erteilt' : 'fehlt';
  r.details.chats_gekoppelt = chats.length;
  r.details.chats_aktiv = chats.filter((c) => c.aktiv !== false).length;
  if (!bot || !g.gesetzt) {
    r.fehlt.push('eigener Bot (Token von BotFather) mit Einwilligung');
    if (!chats.length) r.fehlt.push('Chat koppeln (Einmal-Code)');
    return Object.assign(r, { stand: STAND.nicht, link: link,
      naechster_schritt: 'In Telegram bei BotFather einen Bot anlegen, den Token in DealPilot unter Einstellungen › Konto › Telegram eintragen und die Einwilligung bestätigen. Danach dort einen Einmal-Code erzeugen und ihn deinem Bot schicken. Den Token nie in den Chat schreiben.' });
  }
  if (!bot.webhook_gesetzt || bot.letzter_fehler) {
    r.details.test = 'fehlgeschlagen';
    r.fehlt.push('Webhook bei Telegram');
    return Object.assign(r, { stand: STAND.fehler, link: link, naechster_schritt: 'Telegram meldet einen Fehler am Bot. Den Token unter Einstellungen › Konto › Telegram neu eintragen.' });
  }
  if (!chats.length) {
    r.fehlt.push('Chat koppeln (Einmal-Code)');
    return Object.assign(r, { stand: STAND.nicht, link: link, naechster_schritt: 'Der Bot steht. In DealPilot unter Einstellungen › Konto › Telegram einen Einmal-Code erzeugen und ihn deinem Bot schicken.' });
  }
  r.details.test = 'ok';
  if (!r.details.chats_aktiv) return Object.assign(r, { stand: STAND.verbunden, stillgelegt: true, link: link, naechster_schritt: 'Gekoppelt, aber stillgelegt. Wieder einschalten: integration_trennen mit art telegram und wieder_einschalten true, oder in den Einstellungen.' });
  return Object.assign(r, { stand: STAND.verbunden, link: link, naechster_schritt: 'Verbunden. Schreib deinem Bot in Telegram.' });
}

async function _apiFlow(ctx, k) {
  const d = deps();
  const r = { art: 'api_flow', name: ARTEN.api_flow, details: {}, fehlt: [] };
  let keys = []; try { keys = await d.apiSchluessel(ctx.userId); } catch (e) { keys = []; }
  const jetzt = Date.now();
  const aktiv = keys.filter((x) => !x.revoked_at && !(x.expires_at && new Date(x.expires_at).getTime() < jetzt));
  r.details.schluessel_aktiv = aktiv.length;
  r.details.schluessel = aktiv.slice(0, 20).map((x) => ({ name: x.name || null, bereich: Array.isArray(x.scopes) ? x.scopes.join(', ') : (x.scopes || null),
    angelegt: _tag(x.created_at), zuletzt_genutzt: _tag(x.last_used_at), laeuft_ab: _tag(x.expires_at) }));
  let fl = { linien: [] }; try { fl = await d.flowLinien(ctx.userId, k.plan); } catch (e) { fl = { linien: [] }; }
  r.details.flow_linien = fl.linien || [];
  const apiImPaket = !!(k.plan && k.plan.plan_features && k.plan.plan_features.api_access === true) || k.admin;
  r.details.api_im_paket = apiImPaket;
  const link = einstellungen(ctx, 'account', 'dp-apikey-host');
  if (!apiImPaket && !(fl.linien || []).length) {
    r.fehlt.push('Paket mit API-Zugang');
    return Object.assign(r, { stand: STAND.paket, link: einstellungen(ctx, 'plan'), link_preise: PREISE, naechster_schritt: 'API-Schlüssel gehören zu einem Paket mit API-Zugang.' });
  }
  if (!aktiv.length) {
    r.fehlt.push('aktiver API-Schlüssel');
    return Object.assign(r, { stand: STAND.nicht, link: link, naechster_schritt: 'Einen Schlüssel legst du in DealPilot unter Einstellungen › Konto › API-Schlüssel an. Er wird nur dort einmal angezeigt, nie im Chat. Den Schlüssel für den Makler-Hub legt die Verknüpfung selbst an.' });
  }
  return Object.assign(r, { stand: STAND.verbunden, link: link, naechster_schritt: aktiv.length + ' aktive Schlüssel. Verwalten in den Einstellungen.' });
}

async function _immometrica(ctx) {
  const g = await deps().geheimnis(ctx.userId, 'immometrica');
  const link = einstellungen(ctx, 'account', 'anbieter-host');
  return { art: 'immometrica', name: ARTEN.immometrica, details: { zugangsdaten: g.gesetzt ? 'gesetzt' : 'fehlt', gesetzt_am: g.gesetzt ? _tag(g.seit) : undefined },
    fehlt: g.gesetzt ? [] : ['API-Token aus deinem ImmoMetrica-Konto'], stand: g.gesetzt ? STAND.verbunden : STAND.nicht, link: link,
    naechster_schritt: g.gesetzt ? 'Token gespeichert.' : 'Den Token trägst du in DealPilot unter Einstellungen › Konto › Externe Anbieter ein. Er wird verschlüsselt gespeichert. Nie in den Chat schreiben.' };
}

async function _claude(ctx) {
  let z = []; try { z = await deps().mcpZugaenge(ctx.userId); } catch (e) { z = []; }
  const diese = z.find((x) => String(x.id) === String(ctx.zugangId || ''));
  return { art: 'claude', name: ARTEN.claude, stand: STAND.verbunden, fehlt: [],
    details: { verbindungen: z.length, diese_verbindung_seit: diese ? _tag(diese.created_at) : null,
      inhalte_von_belegen: diese ? (diese.dokumente_lesen === true ? 'freigegeben' : 'ausgeschaltet') : null },
    link: einstellungen(ctx, 'account', 'dp-mcp-host'),
    naechster_schritt: 'Diese Verbindung läuft. Verbindungen und die Freigabe für Inhalte von Belegen verwaltest du unter Einstellungen › Konto › „Mit Claude verbunden“.' };
}

async function _abo(ctx, k) {
  const p = k.plan || {};
  const r = { art: 'abo', name: ARTEN.abo, fehlt: [], link: einstellungen(ctx, 'plan'),
    details: { paket: p.plan_name || p.plan_id || null, status: p.status || null, testphase: !!p.trial,
      bis: _tag(p.trial ? (p.trial_ends_at || p.trial_end) : p.current_period_end), kuendigung_vorgemerkt: !!p.cancel_at_period_end } };
  if (p.status === 'past_due' || p.status === 'unpaid' || p.status === 'incomplete') {
    r.fehlt.push('Zahlung');
    return Object.assign(r, { stand: STAND.fehler, naechster_schritt: 'Die letzte Zahlung ist offen. Zahlungsdaten in DealPilot unter Einstellungen › Paket prüfen.' });
  }
  if (!p.plan_id || p.plan_id === 'free') return Object.assign(r, { stand: STAND.nicht, naechster_schritt: 'Kein bezahltes Paket (Free). Pakete zeigt pakete_und_preise, gebucht wird in DealPilot.', link_preise: PREISE });
  return Object.assign(r, { stand: STAND.verbunden, naechster_schritt: p.trial ? 'Testphase läuft.' : 'Paket aktiv.' });
}

const PRUEFER = { makler_hub: _hub, vivi: _vivi, telegram: _telegram, api_flow: _apiFlow, immometrica: _immometrica, claude: _claude, abo: _abo };

async function _konto(ctx) {
  let plan = null; try { plan = await deps().plan(ctx.userId); } catch (e) { plan = null; }
  let admin = false;
  try { const u = await deps().query('SELECT role FROM users WHERE id = $1', [ctx.userId]); admin = !!(u.rows[0] && u.rows[0].role === 'admin'); } catch (e) { admin = false; }
  return { plan: plan, admin: admin };
}
async function _einzeln(ctx, art, k, test) {
  try { return await PRUEFER[art](ctx, k, test); }
  catch (e) { return { art: art, name: ARTEN[art], stand: STAND.fehler, fehlt: [], details: {}, naechster_schritt: 'Der Stand ließ sich gerade nicht lesen. Später noch einmal.', link: null }; }
}

/* ── Werkzeuge ── */
async function integrationen_status(ctx) {
  const k = await _konto(ctx);
  const liste = [];
  for (const art of Object.keys(ARTEN)) liste.push(await _einzeln(ctx, art, k, false));
  const z = (s) => liste.filter((x) => x.stand === s).length;
  return { ok: true, integrationen: liste,
    zusammenfassung: { verbunden: z(STAND.verbunden), nicht_verbunden: z(STAND.nicht), fehlerhaft: z(STAND.fehler), nicht_im_paket: z(STAND.paket) },
    hinweis: 'Stand je Integration aus DealPilot. Zugangsdaten stehen nur als gesetzt oder fehlt da, nie der Wert. Nenne je Integration '
      + 'den Stand und bei nicht_verbunden oder fehlerhaft den naechster_schritt mit dem Link. Zum Einrichten integration_einrichten mit art. '
      + 'Frag NIE nach Tokens, Passwörtern oder Schlüsseln im Chat, sie werden nur auf den verlinkten Seiten eingegeben.' };
}

async function integration_einrichten(ctx, a) {
  const art = _art((a || {}).art);
  if (!art) return { ok: false, hinweis: 'Unbekannte Integration. Möglich: ' + Object.keys(ARTEN).join(', ') + '.', arten: ARTEN };
  const k = await _konto(ctx);
  const s = await _einzeln(ctx, art, k, true);
  const schritte = SCHRITTE[art](s, ctx);
  const fertig = s.stand === STAND.verbunden && !s.stillgelegt;
  return { ok: true, art: art, name: s.name, stand: s.stand, fertig: fertig, schritte: schritte, details: s.details,
    test: s.details && s.details.test ? s.details.test : (fertig ? 'ok' : 'nicht_moeglich'),
    naechster_schritt: s.naechster_schritt, link: s.link || null, link_preise: s.link_preise || undefined,
    hinweis: (fertig ? 'Die Integration ist eingerichtet und getestet. Sag das dem Nutzer mit den details.'
      : 'Führe den Nutzer Schritt für Schritt: nenne den ersten offenen Schritt mit seinem Link (der Nutzer öffnet ihn selbst, '
        + 'Anmeldung und Zustimmung passieren dort). Bitte ihn, danach Bescheid zu geben, und rufe dann integration_einrichten '
        + 'mit derselben art erneut auf: es prüft und testet neu.')
      + ' Zugangsdaten nie im Chat erfragen oder annehmen. Kundentexte ohne Gedankenstrich.' };
}

const SCHRITTE = {
  makler_hub: (s) => [
    { schritt: 'Paket mit Makler-Hub (Partner Makler)', erledigt: !!(s.details && s.details.im_paket), link: s.details && s.details.im_paket ? undefined : s.link },
    { schritt: 'Im Makler-Hub „Mit DealPilot anmelden“ (Inhaberkonto) und in DealPilot zustimmen', erledigt: !!(s.details && s.details.verknuepft), link: hubSeite() },
    { schritt: 'Verbindung testen (Hub-Werkzeuge abrufen)', erledigt: s.stand === STAND.verbunden }
  ],
  vivi: (s) => [
    { schritt: 'Paket ab Investor', erledigt: s.stand !== STAND.paket },
    { schritt: 'API-Token in ViVi beantragen (Einstellungen, Integrationen, API-Zugang)', erledigt: s.details.zugangsdaten === 'gesetzt' },
    { schritt: 'Token in DealPilot eintragen (Einstellungen › Konto › ViVi)', erledigt: s.details.zugangsdaten === 'gesetzt', link: s.link },
    { schritt: 'Verbindung testen (ViVi /accounts)', erledigt: s.details.test === 'ok' }
  ],
  telegram: (s) => [
    { schritt: 'Bot bei BotFather anlegen und Token in DealPilot eintragen, Einwilligung bestätigen', erledigt: s.details.bot_token === 'gesetzt' && s.details.einwilligung === 'erteilt', link: s.link },
    { schritt: 'Einmal-Code in DealPilot erzeugen und dem Bot schicken', erledigt: s.details.chats_gekoppelt > 0, link: s.link },
    { schritt: 'Verbindung testen (Webhook bei Telegram)', erledigt: s.details.test === 'ok' }
  ],
  api_flow: (s) => [
    { schritt: 'Paket mit API-Zugang oder Flow-Linie', erledigt: s.stand !== STAND.paket },
    { schritt: 'API-Schlüssel in DealPilot anlegen (wird nur dort angezeigt)', erledigt: s.details.schluessel_aktiv > 0, link: s.link }
  ],
  immometrica: (s) => [
    { schritt: 'Token in DealPilot eintragen (Einstellungen › Konto › Externe Anbieter)', erledigt: s.stand === STAND.verbunden, link: s.link }
  ],
  claude: (s) => [
    { schritt: 'Connector in Claude verbunden', erledigt: true },
    { schritt: 'Freigabe für Inhalte von Belegen und Unterlagen (freiwillig)', erledigt: s.details.inhalte_von_belegen === 'freigegeben', link: s.link }
  ],
  abo: (s) => [
    { schritt: 'Paket gebucht und bezahlt', erledigt: s.stand === STAND.verbunden, link: s.link }
  ]
};

async function integration_trennen(ctx, a) {
  a = a || {};
  const art = _art(a.art);
  if (art !== 'makler_hub' && art !== 'telegram') {
    return { ok: false, nicht_ausgefuehrt: true, hinweis: 'In Claude lassen sich nur der Makler-Hub trennen und Telegram stilllegen bzw. wieder einschalten. '
      + 'Alles andere (ViVi-Token, API-Schlüssel, Claude-Verbindungen) verwaltest du in DealPilot unter Einstellungen › Konto. Gelöscht wird hier nichts.' };
  }
  const k = await _konto(ctx);
  const s = await _einzeln(ctx, art, k, false);
  const wieder = a.wieder_einschalten === true;
  if (art === 'makler_hub' && !(s.details && s.details.verknuepft)) return { ok: false, nicht_ausgefuehrt: true, hinweis: 'Der Makler-Hub ist nicht verknüpft, es gibt nichts zu trennen.' };
  if (art === 'telegram' && !(s.details && s.details.chats_gekoppelt)) return { ok: false, nicht_ausgefuehrt: true, hinweis: 'Kein Telegram-Chat gekoppelt.' };
  const frage = art === 'makler_hub'
    ? 'Soll die Verknüpfung mit dem Makler-Hub getrennt werden? Der Hub verliert dann den Zugang zu deinem DealPilot-Konto, auch sein API-Schlüssel wird widerrufen. Neu verbinden geht jederzeit über „Mit DealPilot anmelden“ im Hub.'
    : (wieder ? 'Soll der Telegram-Bot wieder eingeschaltet werden?' : 'Soll der Telegram-Bot stillgelegt werden? Die Kopplung bleibt, nichts wird gelöscht, einschalten geht jederzeit.');
  if (a.bestaetigt !== true) {
    ctx.bestaetigung = frage;
    return { ok: false, rueckfrage: true, nicht_ausgefuehrt: true, hinweis: 'Noch nichts geändert. Erst nach dem Ja des Nutzers mit bestaetigt:true aufrufen.' };
  }
  if (art === 'makler_hub') {
    const n = await deps().hubTrennen(ctx.userId);
    return { ok: true, getrennt: n, stand: STAND.nicht, link_neu_verbinden: hubSeite(),
      hinweis: 'Die Verknüpfung mit dem Makler-Hub ist getrennt. Die Hub-Werkzeuge verschwinden in Claude spätestens nach fünf Minuten bzw. nach dem Neuladen. Neu verbinden: Link öffnen und „Mit DealPilot anmelden“.' };
  }
  const r = await deps().query('UPDATE telegram_links SET aktiv = $2 WHERE user_id = $1 AND bestaetigt_am IS NOT NULL RETURNING 1', [ctx.userId, wieder]);
  return { ok: true, aktiv: wieder, betroffen: r.rows.length, link: s.link,
    hinweis: wieder ? 'Der Telegram-Bot ist wieder eingeschaltet.' : 'Der Telegram-Bot ist stillgelegt. Wieder einschalten: dasselbe Werkzeug mit wieder_einschalten true oder in den Einstellungen.' };
}

const ART_SCHEMA = { type: 'string', enum: Object.keys(ARTEN), description: 'makler_hub, vivi, telegram, api_flow (API-Schlüssel und Flow), immometrica, claude, abo' };
const WERKZEUGE = [
  { name: 'integrationen_status', stufe: 'lesen', fn: integrationen_status, titel: 'Integrationen: Stand',
    beschreibung: 'Stand aller Integrationen des Kontos: Makler-Hub, ViVi, Telegram-Bot, API-Schlüssel und Flow-Linien, ImmoMetrica, '
      + 'Claude-Connector, Abo. Je Integration verbunden, nicht_verbunden, fehlerhaft oder nicht_im_paket, was fehlt, der nächste Schritt '
      + 'und ein Link auf die Stelle in DealPilot. Zugangsdaten nur als gesetzt oder fehlt. Nutze es bei „welche Integrationen habe ich?“, '
      + '„ist ViVi verbunden?“ und nach dem Einrichten zur Kontrolle.',
    parameter: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'integration_einrichten', stufe: 'lesen', fn: integration_einrichten, titel: 'Integration einrichten',
    beschreibung: 'Führt durch die Einrichtung EINER Integration („Richte mir den Makler-Hub ein“, „verbinde ViVi“, „Telegram-Bot einrichten“): '
      + 'prüft den Stand, nennt die Schritte mit erledigt ja oder nein, liefert für Anmeldung, Zustimmung und Zugangsdaten einen Link in '
      + 'DealPilot bzw. zum Hub (dort gibt der Nutzer sie selbst ein) und testet eine bestehende Verbindung echt (Hub, ViVi, Telegram). '
      + 'Nach jedem erledigten Schritt erneut aufrufen. Nimmt NIE Zugangsdaten an, ändert nichts.',
    parameter: { type: 'object', properties: { art: ART_SCHEMA }, required: ['art'], additionalProperties: false } },
  { name: 'integration_trennen', stufe: 'schreiben', fn: integration_trennen, titel: 'Integration trennen',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Trennt die Verknüpfung mit dem Makler-Hub (neu verbinden geht jederzeit) oder legt den Telegram-Bot still bzw. schaltet ihn '
      + 'wieder ein (wieder_einschalten true). Nur auf ausdrücklichen Wunsch, zweistufig: erst ohne bestaetigt (Rückfrage), dann mit '
      + 'bestaetigt:true. Löscht nichts.',
    parameter: { type: 'object', properties: { art: { type: 'string', enum: ['makler_hub', 'telegram'] },
      wieder_einschalten: { type: 'boolean', description: 'nur Telegram: true schaltet den stillgelegten Bot wieder ein' } },
      required: ['art'], additionalProperties: false } }
];

module.exports = { WERKZEUGE, ARTEN, STAND, kontoKurz, appLink, hubSeite, integrationen_status, integration_einrichten, integration_trennen, _setzeDeps, _art };
