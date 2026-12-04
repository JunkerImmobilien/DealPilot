'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/alexaSkill.js — v6010 · DealPilot als Alexa-Skill (Custom Skill, de-DE)
 *
 * Marcel 03.12.2026 „ja mach das alles fertig“. Gerufen von routes/alexa.js, NACH der Prüfung von Amazon-Signatur,
 * Zeitstempel und Skill-ID (services/alexaSignatur.js). Hier:
 *   · Konto: context.System.user.accessToken ist ein Zugangs-Token unseres OAuth-Servers (mcpZugang, Client Amazon
 *     aus ALEXA_CLIENT_ID). Ohne Token: LinkAccount-Karte.
 *   · Frage → die KI-Schleife des Telegram-Bots (agentLauf.laufen) mit dem Werkzeugsatz aus services/mcpKanal.js:
 *     DealPilot-Werkzeuge nach Paket (dieselbe Liste, dieselben Rechte wie der Claude-Connector) und die Hub-Werkzeuge
 *     über den vorhandenen Proxy (mcpHub), sofern das Konto verknüpft ist und der Hub sie liefert.
 *   · Schreibende und kostenpflichtige Werkzeuge: das Modell kann NIE selbst bestätigen (bestaetigt wird entfernt).
 *     Liefert ein Werkzeug bestaetigung_noetig, merkt sich die Sitzung den nächsten Aufruf, Alexa fragt
 *     „Sag ja oder nein“, und erst das gesprochene Ja führt ihn aus.
 *   · Tageslimit des Co-Piloten (routes/ai.js copilotKontingent, ein Zähler für Browser, Telegram, API und Alexa)
 *     und KI-Monatsdeckel (kiVerbrauch, Endpunkt 'alexa', über agentLauf._ruf - keine neue OpenAI-Aufrufstelle).
 *   · Alexa wartet höchstens rund acht Sekunden. Nach 6,5 Sekunden antwortet der Skill „Ich schaue noch nach, sag
 *     weiter“ und rechnet im Hintergrund weiter (Sitzung im Speicher, 10 Minuten).
 *   · Antwort kurz und sprechbar: kein Markdown, keine Tabellen, Einheiten ausgeschrieben, SSML maskiert. Links und der
 *     volle Text stehen zusätzlich auf der Karte in der Alexa-App.
 * ═══════════════════════════════════════════════════════════════════════════ */

const FRIST_MS = 6500;
const SITZUNG_MS = 10 * 60 * 1000;
const JA = /^\s*(ja|jawohl|ja bitte|ja mach|mach das|mach es|ok|okay|genau|richtig|gerne|bitte)\b/i;
const NEIN = /^\s*(nein|nee|nö|lieber nicht|abbrechen|stopp?)\b/i;

const SYSTEM_SPRACHE = 'KANAL ALEXA (Sprachausgabe), gilt STATT des Telegram-Formats: '
  + 'Antworte in höchstens drei kurzen Sätzen, so wie man es laut sagt. Kein Markdown, keine Sternchen, keine Aufzählungen, keine '
  + 'Tabellen, keine Links, keine Emojis, keine Gedankenstriche und keine Semikolons. Einheiten ausschreiben: Euro, Prozent, '
  + 'Quadratmeter, nie €, % oder m². Beträge mit Tausenderpunkt („230.000 Euro“), Alexa liest sie richtig vor. '
  + 'Nenne bei Objekten die Straße, keine Nummern oder IDs. '
  + 'Schreibende oder kostenpflichtige Werkzeuge rufst du normal auf, wenn der Nutzer es will. Kommt bestaetigung_noetig zurück, '
  + 'stellt DealPilot die Ja-oder-Nein-Frage selbst: sag dann nur in einem Satz, was du tun würdest, und stell selbst keine Frage. '
  + 'Für Marktberichte zuerst marktbericht_preis mit stufe (bzw. marktpreis_ohne_objekt), nie direkt abrufen. '
  + 'Liefert ein Werkzeug so_sagen, nimm diese Sätze als Antwort, Zahlen und Wörter unverändert, und ruf es nicht noch einmal auf.';   /* v6040 */

const HINWEIS_RUECKFRAGE = 'NICHT ausgeführt. DealPilot stellt dem Nutzer gleich selbst die Rückfrage (Ja oder Nein). Sag in einem '
  + 'kurzen Satz, was du tun würdest, und stell selbst keine Frage.';

/* Abhängigkeiten, im Prüfer ersetzbar (tools/alexa-pruefen.mjs) */
const _dep = {
  pruefen: (t) => require('./mcpZugang').pruefen(t),
  vorschau: (u) => { const vorschau = require('./vorschau'); return vorschau.darf(u, 'alexa'); },   /* mcp-frei-1 · Alexa bleibt Vorschau, mcp ist fuer alle frei (Marcel 04.12.2026) */
  kontingent: (uid) => require('../routes/ai').copilotKontingent.verbrauchen(uid),
  laufen: (frage, ctx, o) => require('./agentLauf').laufen(frage, ctx, o),
  fuehreAus: (k, m, p) => require('./mcpKanal').fuehreAus(k, m, p),
  mitKontext: (c, fn) => require('./kiVerbrauch').mitKontext(c, fn)
};
function _setze(x) { Object.assign(_dep, x || {}); }
let _fristMs = FRIST_MS;
function _setzeFrist(ms) { _fristMs = ms || FRIST_MS; }

/* ── Sitzungen ───────────────────────────────────────────────────────── */
const _sitzungen = new Map();
function sitzung(id, userId) {
  const j = Date.now();
  for (const [k, v] of _sitzungen) if (j - v.t > SITZUNG_MS) _sitzungen.delete(k);
  let s = _sitzungen.get(id);
  if (!s || s.userId !== userId) { s = { userId: userId, verlauf: [], offen: null, laufend: null, tools: null }; _sitzungen.set(id, s); }
  s.t = j;
  return s;
}

/* ── Sprechbar machen ────────────────────────────────────────────────── */
function sprechbar(t) {
  let s = String(t || '');
  s = s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1');
  s = s.replace(/https?:\/\/\S+/g, 'den Link auf der Karte in der Alexa-App');
  s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '');
  s = s.replace(/[*_`#>|]/g, ' ');
  s = s.replace(/€|\bEUR\b/g, ' Euro').replace(/%/g, ' Prozent').replace(/m²|\bqm\b/g, ' Quadratmeter');
  s = s.replace(/\s[–—-]\s/g, ', ').replace(/;/g, ',');
  s = s.replace(/^\s*[-•]\s+/gm, '').replace(/\s*\n+\s*/g, '. ').replace(/\.\s*\./g, '.');
  s = s.replace(/\s{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  if (s.length > 900) { const cut = s.slice(0, 900); const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? ')); s = (i > 200 ? cut.slice(0, i + 1) : cut) + ' Den Rest findest du auf der Karte in der Alexa-App.'; }
  return s;
}
function ssml(t) { return '<speak>' + String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;') + '</speak>'; }
function karteText(t) { return String(t || '').replace(/[*_`#]/g, '').slice(0, 7000); }

function antwort(text, opt) {
  opt = opt || {};
  const r = { outputSpeech: { type: 'SSML', ssml: ssml(sprechbar(text)) }, shouldEndSession: !!opt.ende };
  if (!opt.ende) r.reprompt = { outputSpeech: { type: 'PlainText', text: opt.reprompt || 'Noch eine Frage?' } };
  if (opt.karte) r.card = opt.karte;
  return { version: '1.0', sessionAttributes: {}, response: r };
}
function verknuepfen() {
  return { version: '1.0', response: { outputSpeech: { type: 'SSML', ssml: ssml('Um DealPilot mit Alexa zu nutzen, verknüpfe bitte zuerst dein DealPilot-Konto. Ich habe dir dafür eine Karte in die Alexa-App geschickt.') },
    card: { type: 'LinkAccount' }, shouldEndSession: true } };
}

/* ── Werkzeugsatz für die Schleife ───────────────────────────────────── */
function _ohneBestaetigt(schema) {
  const p = JSON.parse(JSON.stringify(schema || { type: 'object', properties: {} }));
  p.type = 'object'; p.properties = p.properties || {};
  delete p.properties.bestaetigt; delete p.properties.bestaetigung;   /* v6020 · auch den Einmal-Token sieht das Modell nie */
  if (Array.isArray(p.required)) p.required = p.required.filter((x) => x !== 'bestaetigt' && x !== 'bestaetigung');
  return p;
}

async function werkzeugSatz(s, k) {
  if (!s.tools || Date.now() - s.tools.t > 5 * 60 * 1000) {
    const l = await _dep.fuehreAus(k, 'tools/list', {});
    s.tools = { t: Date.now(), liste: l.tools || [] };
  }
  const liste = s.tools.liste;
  const meta = {};
  liste.forEach((w) => { meta[w.name] = w; });
  return {
    tools: liste.map((w) => ({ type: 'function', name: w.name, description: String(w.description || w.title || w.name).slice(0, 3000),
      parameters: _ohneBestaetigt(w.inputSchema) })),
    finde: (name) => (meta[name] ? { name: name, stufe: (meta[name]._meta && meta[name]._meta.stufe) || 'lesen' } : null),
    ausfuehren: async (name, args) => {
      const a = Object.assign({}, args || {});
      delete a.bestaetigt; delete a.bestaetigung;   /* das Modell bestätigt nie selbst, auch nicht mit einem Token aus einer Antwort */
      const w = meta[name];
      if (w && w._meta && w._meta.hub && w._meta.bestaetigung_noetig) {
        s.offen = { name: name, args: a, frage: 'Soll ich das im Hub ausführen: ' + String(w.title || name).replace(/_/g, ' ') + '?' };
        return { ok: false, nicht_ausgefuehrt: true, bestaetigung_noetig: true, hinweis: HINWEIS_RUECKFRAGE };
      }
      const r = await _dep.fuehreAus(k, 'tools/call', { name: name, arguments: a });
      const sc = (r && r.structuredContent) || {};
      if (sc.bestaetigung_noetig && sc.naechster_aufruf && sc.naechster_aufruf.name) {
        s.offen = { name: sc.naechster_aufruf.name, args: sc.naechster_aufruf.arguments || {}, frage: sc.frage || 'Soll ich das ausführen?' };
        return Object.assign({}, sc, { naechster_aufruf: undefined, hinweis: HINWEIS_RUECKFRAGE });
      }
      /* v6040 · die knappe Fassung mit so_sagen vorn statt des vollen Ergebnisses (portfolio_lesen hatte 41.831 Zeichen) */
      if (sc.so_sagen) s.soSagen = sc.so_sagen;
      return (r && r._kurz) || sc;
    }
  };
}

function _ctx(userId) {
  return { userId: userId, kanal: 'alexa', nummerErfunden: true, letzteListe: null, letztesObjekt: null, protokoll: [],
    merkeObjekt: function (id) { this.letztesObjekt = id; }, merkeListe: function (ids) { this.letzteListe = ids; },
    anlageFertig: async function () {}, merkeAngebot: async function () {}, angebotVerbraucht: async function () {} };
}

function _fehlerText(e) {
  if (e && e.code === 'KI_KONTINGENT') return 'Dein KI-Kontingent für diesen Monat ist aufgebraucht. In der DealPilot-App siehst du, wann es wieder frei ist.';
  if (e && e.code === 'NO_API_KEY') return 'Die KI ist auf diesem Server gerade nicht eingerichtet.';
  return 'Das hat gerade nicht geklappt. Bitte frag gleich noch einmal.';
}

/* Ergebnis eines Laufs in eine Antwort */
function _fertig(s, frage, r) {
  /* v6040 · ohne Text der KI das so_sagen des letzten Werkzeugs, erst dann „keine Antwort“ */
  const text = String((r && r.text) || '').trim() || s.soSagen || 'Dazu habe ich keine Antwort gefunden.';
  s.soSagen = null;
  if (frage) { s.verlauf.push({ rolle: 'user', text: frage }); }
  s.verlauf.push({ rolle: 'assistant', text: text });
  s.verlauf = s.verlauf.slice(-10);
  let gesagt = text;
  if (s.offen) gesagt = text + '\n' + s.offen.frage + ' Sag ja oder nein.';
  return antwort(gesagt, { reprompt: s.offen ? 'Sag ja oder nein.' : 'Noch eine Frage?', karte: { type: 'Simple', title: 'DealPilot', content: karteText(gesagt) } });
}

/* Läuft es länger als die Frist, im Hintergrund weiter und „sag weiter“ */
async function _mitFrist(s, versprechen) {
  const p = versprechen.then((x) => ({ x: x }), (e) => ({ e: e }));
  const fertig = await Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), _fristMs))]);
  if (fertig) { s.laufend = null; return fertig.e ? antwort(_fehlerText(fertig.e)) : fertig.x; }
  s.laufend = p;
  return antwort('Ich schaue noch nach. Sag weiter, dann bekommst du die Antwort.', { reprompt: 'Sag weiter, dann bekommst du die Antwort.' });
}

async function _frage(s, k, text) {
  const lim = await _dep.kontingent(k.userId);
  if (!lim || !lim.ok) return antwort('Dein Tageslimit für den Co-Piloten ist erreicht' + (lim && lim.limit ? ', ' + lim.limit + ' Fragen am Tag' : '') + '. Morgen geht es weiter.', { ende: true });
  s.offen = null; s.soSagen = null;
  const ctx = _ctx(k.userId);
  const lauf = (async () => {
    const satz = await werkzeugSatz(s, k);
    const r = await _dep.mitKontext({ userId: k.userId, endpunkt: 'alexa' }, () => _dep.laufen(text, ctx,
      { werkzeugSatz: satz, systemZusatz: SYSTEM_SPRACHE, verlauf: s.verlauf.slice(-10), model: process.env.ALEXA_MODELL || undefined }));
    return _fertig(s, text, r);
  })();
  return _mitFrist(s, lauf);
}

async function _bestaetigen(s, k) {
  const o = s.offen; s.offen = null;
  const lauf = (async () => {
    const r = await _dep.fuehreAus(k, 'tools/call', { name: o.name, arguments: o.args });
    const sc = (r && r.structuredContent) || {};
    if (sc.bestaetigung_noetig && sc.naechster_aufruf && sc.naechster_aufruf.name) {
      s.offen = { name: sc.naechster_aufruf.name, args: sc.naechster_aufruf.arguments || {}, frage: sc.frage || 'Soll ich das ausführen?' };
      return antwort(s.offen.frage + ' Sag ja oder nein.', { reprompt: 'Sag ja oder nein.' });
    }
    /* v6040 · liefert das Werkzeug so_sagen, ist das die Antwort, ohne zweiten KI-Lauf */
    if (sc.so_sagen && !r.isError) return _fertig(s, null, { text: sc.so_sagen });
    let roh; try { roh = JSON.stringify((r && r._kurz) || sc).slice(0, 6000); } catch (e) { roh = '{}'; }
    const satz = await werkzeugSatz(s, k);
    const z = await _dep.mitKontext({ userId: k.userId, endpunkt: 'alexa' }, () => _dep.laufen(
      'Der Nutzer hat mit Ja bestätigt. Ausgeführt wurde ' + o.name + ', Ergebnis: ' + roh + '. Sag ihm in ein bis zwei Sätzen, was passiert ist.',
      _ctx(k.userId), { werkzeugSatz: satz, systemZusatz: SYSTEM_SPRACHE, verlauf: s.verlauf.slice(-10), model: process.env.ALEXA_MODELL || undefined }));
    return _fertig(s, null, z);
  })();
  return _mitFrist(s, lauf);
}

const HILFE = 'Ich bin DealPilot. Frag mich zum Beispiel: wie läuft mein Portfolio, welches Objekt hat den besten Cashflow, '
  + 'oder was kostet eine Marktpreisindikation für die Hauptstraße. Änderungen und Abrufe, die Kontingent kosten, führe ich erst nach deinem Ja aus.';

/** Eine geprüfte Alexa-Anfrage bearbeiten. opt: { basis } → Antwort-JSON */
async function bearbeiten(a, opt) {
  opt = opt || {};
  const req = (a && a.request) || {};
  const sid = String((a && a.session && a.session.sessionId) || 'ohne');
  if (req.type === 'SessionEndedRequest') { _sitzungen.delete(sid); return { version: '1.0', response: {} }; }
  const sys = (a && a.context && a.context.System) || {};
  const token = (sys.user && sys.user.accessToken) || (a && a.session && a.session.user && a.session.user.accessToken) || '';
  if (!token) return verknuepfen();
  const z = await _dep.pruefen(token);
  if (!z) return verknuepfen();
  if (!z.is_active || !z.email_verified_at) return antwort('Dein DealPilot-Konto ist nicht aktiv oder die E-Mail-Adresse ist nicht bestätigt.', { ende: true });
  if (!(await _dep.vorschau({ id: z.user_id, role: z.role }))) return antwort('DealPilot für Alexa ist für dein Konto noch nicht freigeschaltet. Schreib dafür an info at dealpilot punkt immo.', { ende: true });
  const s = sitzung(sid, z.user_id);
  const k = { userId: z.user_id, role: z.role, quelle: 'alexa', zugangId: z.zugang_id, zustand: z.zustand || {},
    dokumenteLesen: z.dokumente_lesen === true, basis: opt.basis || 'https://app.dealpilot.immo', mitHub: true };

  if (req.type === 'LaunchRequest') return antwort('Hallo, hier ist DealPilot. Was möchtest du wissen?', { reprompt: 'Frag zum Beispiel: wie läuft mein Portfolio.' });
  if (req.type !== 'IntentRequest') return antwort('Was möchtest du wissen?');

  /* Läuft noch eine Antwort, kommt sie zuerst */
  if (s.laufend) {
    const p = s.laufend;
    const f = await Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), _fristMs))]);
    if (!f) return antwort('Ich bin noch nicht fertig. Sag gleich noch einmal weiter.', { reprompt: 'Sag weiter.' });
    s.laufend = null;
    return f.e ? antwort(_fehlerText(f.e)) : f.x;
  }

  const intent = (req.intent && req.intent.name) || '';
  switch (intent) {
    case 'AMAZON.StopIntent':
    case 'AMAZON.CancelIntent':
      if (s.offen) { s.offen = null; return antwort('Abgebrochen, ich habe nichts ausgeführt. Bis bald.', { ende: true }); }
      _sitzungen.delete(sid);
      return antwort('Bis bald.', { ende: true });
    case 'AMAZON.HelpIntent': return antwort(HILFE);
    case 'AMAZON.NavigateHomeIntent': return antwort('Was möchtest du wissen?');
    case 'AMAZON.FallbackIntent': return antwort('Das habe ich nicht verstanden. Frag zum Beispiel: wie läuft mein Portfolio.');
    case 'AMAZON.YesIntent':
      if (s.offen) return _bestaetigen(s, k);
      return antwort('Wobei soll ich ja sagen? Stell mir einfach eine Frage.');
    case 'AMAZON.NoIntent':
      if (s.offen) { s.offen = null; return antwort('Gut, ich habe nichts ausgeführt. Noch eine Frage?'); }
      return antwort('Alles klar. Noch eine Frage?');
    case 'WeiterIntent': return antwort('Gerade läuft nichts. Was möchtest du wissen?');
    case 'FrageIntent': {
      const slot = req.intent.slots && req.intent.slots.frage;
      const text = String((slot && slot.value) || '').trim().slice(0, 1000);
      if (!text) return antwort('Was möchtest du wissen?');
      if (s.offen && JA.test(text)) return _bestaetigen(s, k);
      if (s.offen && NEIN.test(text)) { s.offen = null; return antwort('Gut, ich habe nichts ausgeführt. Noch eine Frage?'); }
      return _frage(s, k, text);
    }
    default: return antwort('Das habe ich nicht verstanden. Frag zum Beispiel: wie läuft mein Portfolio.');
  }
}

module.exports = { bearbeiten, sprechbar, ssml, antwort, verknuepfen, werkzeugSatz, SYSTEM_SPRACHE, FRIST_MS, _setze, _setzeFrist,
  _sitzungenLeeren: () => _sitzungen.clear(), _sitzung: (id) => _sitzungen.get(id) };
