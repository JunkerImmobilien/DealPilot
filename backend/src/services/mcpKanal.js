'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcpKanal.js — v6010 · DealPilot-Werkzeuge über weitere Kanäle: Hub-Assistent und Alexa
 *
 * Marcel 03.12.2026 „ja mach das alles fertig“ (abgestimmt mit der Makler-Hub-Sitzung):
 *   · Hub → DealPilot (routes/hubMcp.js, POST /api/v1/hub/mcp): der Hub-Assistent (Siri, Telegram, WhatsApp) nutzt die
 *     DealPilot-Werkzeuge. Vertrag: Dateien/Makler-Hub/Hub-nach-DealPilot.md.
 *   · Alexa (routes/alexa.js, services/alexaSkill.js): die KI-Schleife des Telegram-Bots ruft die Werkzeuge hierüber.
 *
 * KEINE ZWEITE WERKZEUGSCHICHT: Liste (mcpWerkzeuge.liste), Rechte (mcpRpc.konto + mcpRechte.darf, Plan-Merkmale je
 * Aufruf frisch), Ausführung (mcpWerkzeuge.aufrufen mit Preisansage und Objektgrenze) und Hub-Proxy (mcpHub) sind
 * dieselben wie beim Claude-Connector (/mcp). Anders als dort:
 *   · Ausgabe im Klartext (Marcel 03.12.2026: die Daten gehen an OpenAI als Auftragsverarbeiter, wie beim Telegram-Bot).
 *     Nur die Inhalte von Belegen und Unterlagen (INHALT_WERKZEUGE) laufen geschwärzt, und nur mit dem Schalter des
 *     Kanals (Hub: Einstellung hub_assistent.unterlagen_lesen, Alexa: Häkchen der Verbindung).
 *   · Schreibende Werkzeuge laufen erst mit bestaetigt:true. Der erste Aufruf liefert bestaetigung_noetig, frage,
 *     vorschau und naechster_aufruf. Kostenpflichtige wie im Connector: Preisansage, dann Abruf mit bestaetigt:true.
 *   · Hub-Werkzeuge (hub_…) nur, wenn der Kanal sie mitbringt (Alexa ja, Hub nein: keine Schleife Hub → DP → Hub).
 *   · Protokoll (mcp_protokoll ohne Inhalte): Werkzeug mit Vorsilbe des Kanals, „hub/objekte_liste“, „alexa/…“.
 *     mcp_protokoll.zugang_id ist eine Zahl, für den Hub deshalb leer.
 * ═══════════════════════════════════════════════════════════════════════════ */
const werkzeuge = require('./mcpWerkzeuge');
const rechte = require('./mcpRechte');
const hub = require('./mcpHub');
const schwaerzen = require('./mcpSchwaerzen');
const zugang = require('./mcpZugang');

const KANAELE = { hub: 'Hub-Assistent', alexa: 'Alexa' };
/* Preisansage → Abruf (der zweite Aufruf nach dem Ja) */
const ABRUF_NACH = { marktbericht_preis: 'marktbericht_abrufen', marktpreis_ohne_objekt: 'marktpreis_ohne_objekt_abrufen' };

const TEXT_DOKUMENTE_AUS = {
  hub: 'Das Lesen von Inhalten deiner Belege und Unterlagen ist für den Hub-Assistenten ausgeschaltet. Nichts wurde gelesen. '
    + 'Einschalten kannst du es in DealPilot unter Einstellungen › Konto › „Hub-Assistent“ mit dem Häkchen „Hub-Assistent darf '
    + 'Unterlagen-Inhalte lesen“. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.',
  alexa: 'Das Lesen von Inhalten deiner Belege und Unterlagen ist für Alexa ausgeschaltet. Nichts wurde gelesen. Einschalten kannst '
    + 'du es in DealPilot unter Einstellungen › Konto › „Mit Claude verbunden“ beim Eintrag Amazon Alexa.'
};

/* Planleser und Hub-Leser: im Betrieb die echten, im Prüfer ersetzbar */
let _planLeser = (uid) => require('./subscriptionService').getEffectivePlan(uid);
function _setzePlanLeser(fn) { _planLeser = fn; }
let _aufrufer = (z, name, args, basis) => werkzeuge.aufrufen(z, name, args, basis);
function _setzeAufrufer(fn) { _aufrufer = fn || ((z, name, args, basis) => werkzeuge.aufrufen(z, name, args, basis)); }

/* Zustand zwischen zwei Aufrufen (letzte Liste, letztes Objekt, Preisansage), wenn der Kanal keinen Zugang hat (Hub):
   im Speicher je Kanal und Konto, zwei Stunden. Ein Neustart verliert ihn - die Preisansage ist dann neu zu holen. */
const ZUSTAND_MS = 2 * 60 * 60 * 1000;
const _zustand = new Map();
function _zustandLesen(k) {
  if (k.zustand) return k.zustand;
  const e = _zustand.get(k.quelle + '|' + k.userId);
  return e && Date.now() - e.t < ZUSTAND_MS ? e.z : {};
}
async function _zustandSchreiben(k, z) {
  if (k.zugangId) { try { await zugang.zustandSpeichern(k.zugangId, z); } catch (e) { /* Komfort */ } k.zustand = z; return; }
  _zustand.set(k.quelle + '|' + k.userId, { t: Date.now(), z: z });
  if (_zustand.size > 5000) { const j = Date.now(); for (const [x, v] of _zustand) if (j - v.t > ZUSTAND_MS) _zustand.delete(x); }
}

function _sk(k) { return k.quelle + (k.zugangId ? ':' + k.zugangId : ''); }   /* Schlüssel der Platzhalter-Zuordnung */

function _meta(w, stufe) {
  return { stufe: stufe === 'kostet' || stufe === 'schreiben' ? stufe : 'lesen', kostet_kontingent: stufe === 'kostet',
    bestaetigung_noetig: stufe === 'kostet' || stufe === 'schreiben', unterlagen_inhalt: !!werkzeuge.INHALT_WERKZEUGE[w.name] };
}

/** Rechte des Kontos (dieselbe Rechnung wie /mcp, ohne Zwischenspeicher). */
async function _konto(k, mitHub) {
  let plan = null;
  try { plan = await _planLeser(k.userId); } catch (e) { plan = null; }
  const dp = rechte.bereiche(k.role, plan && plan.plan_features);
  let h = { stand: 'aus', tools: [], produkt: null };
  if (mitHub && hub.bereit()) {
    if (await hub.planErlaubt(k.userId, k.role, async () => plan)) h = await hub.stand(k.userId);
    else h = { stand: 'plan', tools: [], produkt: null };
  }
  return { dp: dp, hub: h };
}

async function liste(k) {
  const ko = await _konto(k, !!k.mitHub);
  const eigene = werkzeuge.liste().filter((w) => { const f = werkzeuge.finde(w.name); return f && rechte.darf(w.name, f.stufe, ko.dp); })
    .map((w) => Object.assign({}, w, { _meta: Object.assign({}, w._meta || {}, _meta(w, (werkzeuge.finde(w.name) || {}).stufe)) }));
  const hubW = k.mitHub ? hub.fuerListe(ko.hub).map((w) => Object.assign(w, { _meta: { stufe: w.annotations.readOnlyHint ? 'lesen' : 'schreiben',
    kostet_kontingent: false, bestaetigung_noetig: !w.annotations.readOnlyHint, unterlagen_inhalt: false, hub: true } })) : [];
  return { tools: eigene.concat(hubW) };
}

function _antwort(erg, isError) {
  let text;
  let roh = erg;
  const content = [];
  if (erg && typeof erg === 'object' && erg._darstellung && typeof erg._darstellung.markdown === 'string') {
    content.push({ type: 'text', text: erg._darstellung.markdown });
    roh = Object.assign({}, erg); delete roh._darstellung;
  }
  try { text = JSON.stringify(roh == null ? {} : roh, null, 1); } catch (e) { text = String(roh); }
  if (text.length > 90000) text = text.slice(0, 90000) + '\n… (gekürzt)';
  content.push({ type: 'text', text: text });
  return { content: content, isError: !!isError, structuredContent: roh && typeof roh === 'object' && !Array.isArray(roh) ? roh : { wert: roh } };
}

function _kurz(name, args) {
  try { return require('./flowAgent').kurz(name, args); } catch (e) { return name; }
}

function _frage(w, name, args) {
  const titel = (w && (w.titel || w.name)) || name;
  const k = _kurz(name, args);
  const teil = k && k !== name ? k.slice(name.length + 2) : '';
  const t = String(titel).replace(/_/g, ' ');
  return 'Soll ich das so in DealPilot ausführen: ' + t.charAt(0).toUpperCase() + t.slice(1) + (teil ? ' (' + teil + ')' : '') + '?';
}

const _eigene = new Map();
async function _eigeneAnschriften(userId) {
  const c = _eigene.get(userId);
  if (c && Date.now() - c.t < 5 * 60 * 1000) return c.liste;
  let l = [];
  try {
    const { query } = require('../db/pool');
    const r = await query("SELECT data->>'str' AS str, data->>'hnr' AS hnr FROM objects WHERE user_id = $1", [userId]);
    l = r.rows.filter((x) => x.str).map((x) => x.str + ' ' + (x.hnr || ''));
  } catch (e) { l = (c && c.liste) || []; }
  _eigene.set(userId, { t: Date.now(), liste: l });
  if (_eigene.size > 5000) _eigene.clear();
  return l;
}

async function _hubAufruf(k, name, args, t0) {
  const nameOhne = hub.ohneVorsilbe(name);
  const ende = (ok, text) => { zugang.protokoll(k.userId, k.zugangId || null, k.quelle + '/' + name, ok, Date.now() - t0);
    return _antwort({ ok: false, nicht_ausgefuehrt: true, hinweis: text }, true); };
  if (!k.mitHub) return ende(false, 'Hub-Werkzeuge gibt es über diesen Weg nicht. Nichts wurde ausgeführt.');
  if (!hub.bereit()) return ende(false, 'Die Hub-Werkzeuge sind auf diesem Server nicht eingerichtet.');
  let plan = null;
  if (hub.einstellungen().minPlan) { try { plan = await _planLeser(k.userId); } catch (e) { plan = null; } }
  if (!(await hub.planErlaubt(k.userId, k.role, async () => plan))) return ende(false, 'Die Hub-Werkzeuge sind für dieses DealPilot-Paket nicht freigeschaltet.');
  const x = await hub.werkzeug(k.userId, nameOhne);
  if (x.stand.stand === 'nicht_verknuepft') return ende(false, 'Dein DealPilot-Konto ist mit keinem Hub verknüpft.');
  if (x.stand.stand !== 'ok') return ende(false, 'Der Hub antwortet gerade nicht.');
  if (!x.werkzeug) return ende(false, 'Dieses Hub-Werkzeug gibt es für dein Konto nicht (mehr). Nichts wurde ausgeführt.');
  const r = await hub.aufrufen(k.userId, nameOhne, args);
  if (r.fehler) return ende(false, r.fehler);
  const texte = (r.content || []).filter((c) => c && c.type === 'text' && typeof c.text === 'string').map((c) => c.text);
  zugang.protokoll(k.userId, k.zugangId || null, k.quelle + '/' + name, !r.isError, Date.now() - t0);
  const text = texte.join('\n').slice(0, 90000) || '(keine Textantwort)';
  let sc; try { sc = JSON.parse(text); } catch (e) { sc = { text: text }; }
  return { content: [{ type: 'text', text: text }], isError: !!r.isError, structuredContent: sc && typeof sc === 'object' && !Array.isArray(sc) ? sc : { wert: sc } };
}

/** Ein Werkzeugaufruf. → { content, isError, structuredContent } */
async function aufruf(k, name, argumente) {
  const t0 = Date.now();
  name = String(name || '');
  const prot = (ok) => zugang.protokoll(k.userId, k.zugangId || null, k.quelle + '/' + name, ok, Date.now() - t0);
  /* Platzhalter aus geschwärzten Unterlagen zurücktauschen; was nicht zuzuordnen ist, geht nicht hinaus */
  const rt = schwaerzen.zuruecktauschen(k.userId, _sk(k), argumente && typeof argumente === 'object' ? argumente : {});
  if (!rt.ok) { prot(false); return _antwort({ ok: false, nicht_ausgefuehrt: true, hinweis: rt.text }, true); }
  const args = Object.assign({}, rt.args);
  if (hub.istHub(name)) return _hubAufruf(k, name, args, t0);
  const w = werkzeuge.finde(name);
  if (!w) { prot(false); return _antwort({ ok: false, nicht_ausgefuehrt: true, hinweis: 'Unbekanntes Werkzeug: ' + name.slice(0, 80) }, true); }
  const ko = await _konto(k, false);
  if (!rechte.darf(name, w.stufe, ko.dp)) { prot(false); return _antwort({ ok: false, nicht_ausgefuehrt: true, gesperrt: 'paket', hinweis: rechte.TEXT_GESPERRT }, true); }
  if (werkzeuge.INHALT_WERKZEUGE[name] && k.dokumenteLesen !== true) {
    prot(false);
    return _antwort({ ok: false, nicht_ausgefuehrt: true, gesperrt: 'dokumente', hinweis: TEXT_DOKUMENTE_AUS[k.quelle] || TEXT_DOKUMENTE_AUS.hub }, true);
  }
  /* Schreibend: erst Vorschau und Frage, ausgeführt wird nur mit bestaetigt:true */
  if (w.stufe === 'schreiben' && args.bestaetigt !== true) {
    prot(false);
    const ohne = Object.assign({}, args); delete ohne.bestaetigt;
    return _antwort({ ok: false, nicht_ausgefuehrt: true, bestaetigung_noetig: true, frage: _frage(w, name, ohne),
      vorschau: { werkzeug: name, argumente: ohne }, naechster_aufruf: { name: name, arguments: Object.assign({}, ohne, { bestaetigt: true }) },
      hinweis: 'Nichts wurde geändert. Erst nach dem ausdrücklichen Ja des Nutzers denselben Aufruf mit bestaetigt:true senden.' }, false);
  }
  const z = { user_id: k.userId, zugang_id: k.zugangId || null, zustand: _zustandLesen(k) };
  const ki = require('./kiVerbrauch');
  let r;
  try {
    r = await ki.mitKontext({ userId: k.userId, endpunkt: k.quelle }, () => _aufrufer(z, name, args, k.basis));
  } catch (e) {
    r = { fehler: true, ergebnis: { fehler: String((e && e.message) || e).slice(0, 300) } };
  }
  prot(!r.fehler && !(r.ergebnis && r.ergebnis.ok === false));
  if (r.ctx) await _zustandSchreiben(k, werkzeuge.zustandAus(r.ctx));
  let erg = r.ergebnis;
  if (erg && typeof erg === 'object' && !Array.isArray(erg)) {
    erg = Object.assign({}, erg);
    delete erg.hinweis_claude;
    if (w.stufe === 'kostet' && erg.nicht_ausgefuehrt) erg.bestaetigung_noetig = true;
    if (erg.bestaetigungsfrage) {
      erg.bestaetigung_noetig = true;
      erg.frage = String(erg.bestaetigungsfrage).replace(/\*/g, '').replace(/\s*Antworte\s+Ja\s+oder\s+Nein\.?\s*$/i, '').trim();
      if (ABRUF_NACH[name]) erg.naechster_aufruf = { name: ABRUF_NACH[name], arguments: { bestaetigt: true } };
      else if (w.stufe === 'schreiben') erg.naechster_aufruf = { name: name, arguments: Object.assign({}, args, { bestaetigt: true }) };
      erg.hinweis_kanal = 'Frage den Nutzer. Erst nach seinem ausdrücklichen Ja naechster_aufruf senden.';
    }
  }
  /* Nur Inhalte von Belegen und Unterlagen werden geschwärzt (Rücktausch über _sk) */
  if (werkzeuge.INHALT_WERKZEUGE[name]) {
    try {
      const zo = schwaerzen.zuordnung(k.userId, _sk(k));
      schwaerzen.eigeneAnschriftenSetzen(zo, await _eigeneAnschriften(k.userId));
      erg = schwaerzen.struktur(zo, erg, { mieter: schwaerzen.stufe() === 'alles', namenFelder: false });
    } catch (e) {
      return _antwort({ ok: false, hinweis: 'Die Ausgabe ließ sich nicht sicher aufbereiten und wird deshalb nicht gezeigt.' }, true);
    }
  }
  return _antwort(erg, r.fehler);
}

/**
 * fuehreAus(k, method, params) — derselbe Weg wie /mcp für weitere Kanäle.
 * k: { userId, role, quelle: 'hub'|'alexa', zugangId?, zustand?, dokumenteLesen, basis, mitHub }
 * tools/list → { tools } · tools/call → { content, isError, structuredContent }
 */
async function fuehreAus(k, method, params) {
  if (!k || !k.userId || !KANAELE[k.quelle]) throw new Error('fuehreAus: Kanal unvollständig');
  const p = params || {};
  if (method === 'tools/list') return liste(k);
  if (method === 'tools/call') return aufruf(k, p.name, p.arguments || {});
  const e = new Error('method unbekannt'); e.status = 400; throw e;
}

/** Hub: Konto mit aktiver Hub-Verknüpfung, Rolle, Status und Schalter „Unterlagen-Inhalte“. null = keine Verknüpfung. */
async function hubKonto(userId) {
  const { query } = require('../db/pool');
  const r = await query(
    "SELECT u.id, u.role, u.is_active, u.email_verified_at, "
    + "(SELECT s.wert FROM user_settings s WHERE s.user_id = u.id AND s.schluessel = 'hub_assistent') AS einstellung "
    + "FROM users u WHERE u.id = $1 AND EXISTS (SELECT 1 FROM hub_verbindungen v WHERE v.user_id = u.id AND v.revoked_at IS NULL)", [userId]);
  if (!r.rowCount) return null;
  const x = r.rows[0];
  const e = x.einstellung && typeof x.einstellung === 'object' ? x.einstellung : {};
  return { userId: x.id, role: x.role, aktiv: !!x.is_active && !!x.email_verified_at, unterlagenLesen: e.unterlagen_lesen === true };
}

module.exports = { fuehreAus, liste, aufruf, hubKonto, KANAELE, ABRUF_NACH, TEXT_DOKUMENTE_AUS, _setzePlanLeser, _setzeAufrufer,
  _zustandLeeren: () => _zustand.clear() };
