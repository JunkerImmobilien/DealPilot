'use strict';
/**
 * KI-Analyse-Route — server-seitiger Proxy zu OpenAI mit Web-Search.
 *
 * POST /api/v1/ai/analyze
 *   Body: { objekt: {...}, kennzahlen: {...}, finanzierung: {...} }
 *   Auth: Bearer JWT
 *   Limit: ai_analyses_monthly (Plan-Limit)
 *
 * GET /api/v1/ai/status
 *   Public — gibt zurück, ob server-seitige KI verfügbar ist (API-Key gesetzt).
 */

const express = require('express');
const config = require('../config');
const rateLimit = require('express-rate-limit');
const { authenticate: _authRoh } = require('../middleware/auth');
const kiVerbrauch = require('../services/kiVerbrauch');   /* v3318 */
/* ══ v3318 · DER MONATSDECKEL SITZT VOR JEDER KI-ROUTE ═════════════════════
   Jede Route dieser Datei nennt `authenticate` - hier wird daraus die Kette
   [Anmeldung, KI-Pruefung]. Die Pruefung laeuft NACH der Anmeldung (req.user steht)
   und VOR dem Handler: wer sein Kontingent aufgebraucht hat, bekommt eine freundliche
   429 mit code KI_KONTINGENT statt eines OpenAI-Fehlers. Ausgenommen: GET, eigener
   OpenAI-Schluessel und die Wege, die fail-soft bleiben muessen (Live-Hilfe, Live-
   Transkription) - die pruefen intern selbst und liefern dann still nichts. */
const _KI_FREI = ['/credits/demo-purchase', '/voice-quickmatch', '/transcribe-chunk'];
async function _kiPruefung(req, res, next) {
  try {
    if (req.method !== 'POST' || _KI_FREI.indexOf(req.path) >= 0) return next();
    const b = req.body || {};
    if (typeof b.userApiKey === 'string' && b.userApiKey.startsWith('sk-')) return next();
    /* v3357 · Partnerplatz: KI vom Partner ausgeschaltet */
    if (req.user && req.user.id) {
      const _pk = await require('../services/partnerKunden').kiErlaubt(req.user.id).catch(() => ({ ok: true }));
      if (!_pk.ok) return res.status(403).json({ error: 'partner_recht', message: _pk.message });
    }
    /* ohne Vorgang (Middleware in index.js fehlt): hier einen anlegen, sonst fehlt der Nutzer in der Zeile */
    if (!kiVerbrauch.vorgangAktuell()) kiVerbrauch.setzeKontext({ req: req });
    /* v6220 · eigener Schluessel als ungueltig/ohne Guthaben markiert: gleich klare Meldung (424), kein Rueckfall */
    if (req.user && req.user.id) await require('../services/kiSchluessel').aufloesen({ userId: req.user.id });
    await kiVerbrauch.vorAufruf({});
    return next();
  } catch (e) {
    if (e && e.code === 'KI_EIGENER_SCHLUESSEL') return res.status(424).json({ error: e.message, message: e.message, code: e.code });
    if (kiVerbrauch.antwortBeiSperre(res, e)) return;
    return next();   /* Pruefung gestoert -> Aufruf laeuft (fail-open, s. kiVerbrauch.js) */
  }
}
const authenticate = [_authRoh, _kiPruefung];
const { requireUnderLimit } = require('../middleware/planLimits');
const usageService = require('../services/usageService');
const openaiService = require('../services/openaiService');
const aiCreditsService = require('../services/aiCreditsService');  // V63.86
const dokumentSchemas = require('../services/dokumentSchemas');   /* v1678 */
const schwaerzen = require('../services/schwaerzen');   /* v2210 */
const { mieterAusText } = require('../services/mieterName');   /* v3150 · Mietername nur hier, nie an die KI */
const plzValidator = require('../services/plzValidator');  // V229: PLZ-Halluzinationsschutz
const voiceExtractService = require('../services/voiceExtractService');  // v503-voice
const marketRatesService = require('../services/marketRatesService');  /* v1951: Marktzins fuer die Quick-Check-Einordnung */
const mietBelegeService = require('../services/mietBelegeService');    /* v2500: Vergleichswerte der Mietpreis-Analyse */

/* v947-mbsource
 * ──────────────────────────────────────────────────────────────────────────
 * Die Pilot-Analyse sah den Marktbericht bisher NICHT. payload.marktbewertung
 * trug genau zwei handgetippte Formularfelder (svwert, ds2_marktmiete) — keine
 * Vergleichsbasis, keine Spanne, keine Konfidenz, keine Historie.
 * Hier holen wir den echten Stand aus dem mb-Backend. Same-Origin-Netz, der
 * Browser ist daran nicht beteiligt.
 * user_id kommt IMMER aus req.user.id, nie aus dem Body -> ein Nutzer kann sich
 * keine fremden Berichte in seinen Prompt holen (User-Bindung v942).
 */
const MB_BASE = (process.env.MB_BACKEND_URL || 'http://mb-backend:4000/api/v1/marktbericht').replace(/\/+$/, '');

async function _mbHistoryFor(userId, ref) {
  if (!ref || !userId) return null;
  try {
    const url = MB_BASE + '/objects/history?user_id=' + encodeURIComponent(userId) +
                '&ref=' + encodeURIComponent(ref);
    const r = await fetch(url);
    if (!r.ok) return null;
    const j = await r.json();
    const h = (j && j.history) || [];
    const reps = h.filter(function (x) { return x && x.report_id != null; })
                  .sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
    if (!reps.length) return null;
    const last = reps[reps.length - 1];
    return {
      anzahl: reps.length,
      aktuell: last,
      /* ══ v2150 · DIE STUFE-3-WERTE FAHREN MIT ════════════════════════
       *
       * Marcel am 12.10.2026: „auch wenn Stufe 3 gerechnet wurde sollte
       * auf jedenfall auch der Verkehrswert mit einfliessen und die
       * Gesamtbewertung einfliessen."
       *
       * GEMESSEN: `/objects/history` liefert sie seit v1963/v1965
       * (`sachwert_eur`, `ertragswert_eur`, `fuehrend` + Grund + Quelle).
       * Der Verlauf hier nahm davon NICHTS mit — nur Marktwert und
       * Deal-Score. Die Zahlen lagen in der Antwort und kamen eine
       * Ebene weiter nicht an.
       *
       * Fuer eine Entwicklungsaussage braucht es sie im VERLAUF, nicht
       * nur im aktuellen Stand: ein Sachwert, der ueber vier Berichte
       * steigt, ist eine Aussage — ein einzelner ist ein Punkt. */
      verlauf: reps.map(function (x) {
        return {
          datum: x.created_at,
          marktwert: x.market_value != null ? Number(x.market_value) : null,
          deal_score: x.deal_score != null ? Number(x.deal_score) : null,
          sachwert: x.sachwert_eur != null ? Number(x.sachwert_eur) : null,
          ertragswert: x.ertragswert_eur != null ? Number(x.ertragswert_eur) : null,
          /* v2999 · amtlicher Vergleichswert, nur wenn er aus Kaufpreisen stammt */
          vergleichswert: x.irw_vergleichswert_eur != null ? Number(x.irw_vergleichswert_eur)
            : (x.vergleichsfaktor_amtlich && x.vergleichswert_eur != null ? Number(x.vergleichswert_eur) : null),
          fuehrend: x.fuehrend || null,
        };
      }),
    };
  } catch (e) {
    console.warn('[ai] Marktbericht-Lookup fehlgeschlagen:', e.message);
    return null;   /* Der Bericht ist Kuer — er darf die Analyse nie blockieren. */
  }
}

const router = express.Router();

// V204 SECURITY-FIX (H5): Extract-Endpoints (extract-expose, extract-market-data)
// hatten KEIN Credit-Verbrauch — User konnte unbegrenzt OpenAI-Calls auf Marcels
// Server-Key auslösen. Schutz jetzt: harter Rate-Limit pro User (nicht pro IP).
// 30 Extractions/h pro User = mehr als jeder legitime Workflow braucht.
/* v3350 · Marcel 13.11.2026: „Das KI-Limit soll VOR dem Einlesen geprüft werden. Wenn es nur ein paar mehr
   Aufrufe sind, sollen die PDFs trotzdem gelesen werden.“ Gemessen: 13 Lindenallee-PDFs brauchen rund 30
   Abrufe; beim zweiten Paket in der Stunde liefen die halben Dateien leer. Bis v3349 stand hier
   express-rate-limit (30/h, fest). Jetzt ein eigener Zähler je Nutzer (gleitende Stunde) mit Reservierung:
   POST /ai/kontingent/reservieren { anzahl } prüft VOR dem Einlesen. Passt das Paket mit höchstens
   EXTRACT_TOLERANZ Abrufen über die Grenze, gilt für 20 Minuten eine erhöhte Grenze (genau so viele Abrufe,
   wie das Paket braucht). Sonst sagt die Antwort, wie viele frei sind und ab wann wieder - gelesen wird nichts. */
/* v3999 · Marcel 23.11.2026: von 30 auf 60 je Stunde angehoben. Ein Objekt mit allen Unterlagen ueber mehrere Jahre
   braucht rund 40 Auslesen (Gesamt-Flow F25). Die Kosten deckelt kiVerbrauch je Monat. */
const EXTRACT_MAX = 60, EXTRACT_FENSTER_MS = 60 * 60 * 1000, EXTRACT_TOLERANZ = 10, EXTRACT_RESERV_MS = 20 * 60 * 1000;
const _extractLog = new Map();   /* key -> [Zeitstempel] */
const _extractReserv = new Map(); /* key -> { bis, max } */
function _extractKey(req) { return req.user && req.user.id ? 'u:' + req.user.id : 'ip:' + req.ip; }
function _extractStand(key) {
  const jetzt = Date.now();
  const log = (_extractLog.get(key) || []).filter(function (t) { return jetzt - t < EXTRACT_FENSTER_MS; });
  _extractLog.set(key, log);
  const r = _extractReserv.get(key);
  const max = (r && r.bis > jetzt) ? Math.max(EXTRACT_MAX, r.max) : EXTRACT_MAX;
  const frei_ab = log.length ? new Date(log[0] + EXTRACT_FENSTER_MS).toISOString() : null;
  return { genutzt: log.length, max: max, grundgrenze: EXTRACT_MAX, frei: Math.max(0, max - log.length), frei_ab: frei_ab, toleranz: EXTRACT_TOLERANZ };
}
function extractLimiter(req, res, next) {
  const key = _extractKey(req), st = _extractStand(key);
  if (st.genutzt >= st.max) {
    res.set('Retry-After', String(st.frei_ab ? Math.max(1, Math.ceil((Date.parse(st.frei_ab) - Date.now()) / 1000)) : 3600));
    return res.status(429).json({ error: 'Zu viele Dokument-Auswertungen in einer Stunde. Bitte etwas warten oder einen eigenen OpenAI-Schlüssel in den Einstellungen hinterlegen.', kontingent: st });
  }
  _extractLog.get(key).push(Date.now());
  next();
}
extractLimiter._stand = _extractStand;
extractLimiter._key = _extractKey;
extractLimiter._reservieren = function (key, anzahl) {
  const st = _extractStand(key), n = Math.max(0, Math.round(Number(anzahl) || 0));
  const bedarf = st.genutzt + n;
  if (bedarf <= st.max) return Object.assign({ ok: true, benoetigt: n, ueber: 0 }, st);
  if (bedarf <= EXTRACT_MAX + EXTRACT_TOLERANZ) {
    _extractReserv.set(key, { bis: Date.now() + EXTRACT_RESERV_MS, max: bedarf });
    return Object.assign({ ok: true, benoetigt: n, ueber: bedarf - EXTRACT_MAX }, _extractStand(key));
  }
  return Object.assign({ ok: false, benoetigt: n, ueber: bedarf - EXTRACT_MAX }, st);
};

/* ═══════════════════════════════════════════════════════════════════════
   v1290d · DER DIALOG BRAUCHT EINE EIGENE SCHRANKE
   ═══════════════════════════════════════════════════════════════════════
   Gemessen am 10.09.2026 beim Testen des Sprechlaufs: nach zwei
   Durchlaeufen kam

     „Zu viele PDF-Extraktionen — bitte 1h warten"

   mitten im Gespraech. Zwei Fehler auf einmal.

   1. DIE ZAHL PASST NICHT ZUM WEG. Der Limiter stammt aus der Zeit, als
      es nur den PDF-Exposé-Import gab: 30 Auswertungen je Stunde, „mehr
      als jeder legitime Workflow braucht". Fuer ein Dokument stimmt das.
      Der gefuehrte Sprechlauf stellt aber **16 Fragen**, und jede Antwort
      ist ein Aufruf — dazu Nachhaken, Zwischenfragen, ein zweiter Anlauf,
      wenn etwas nicht verstanden wurde. **Nach EINEM Durchlauf ist die
      Haelfte weg, nach zweien ist der Nutzer gesperrt.** Der Hauptweg der
      Objektaufnahme faellt damit an seiner eigenen Schutzschranke aus.

   2. DER TEXT NENNT PDFs, waehrend jemand spricht. Eine Fehlermeldung,
      die vom falschen Vorgang redet, schickt den Nutzer in die falsche
      Richtung — er sucht den Fehler bei einem Dokument, das er gar nicht
      hochgeladen hat.

   DER SCHUTZZWECK BLEIBT. Es geht darum, dass niemand unbegrenzt Aufrufe
   auf dem Server-Schluessel ausloest. Der wird nicht aufgegeben, nur
   richtig bemessen:

     Dialog   150 Aufrufe/Stunde je Nutzer.
              Ein voller Sprechlauf braucht 20 bis 30; das sind fuenf
              Durchlaeufe in einer Stunde, und mehr macht niemand.
              Eine gesprochene Antwort kostet gemessen unter 0,1 Cent
              (die Transkription ist der groesste Posten, das Gesagte
              selbst faellt kaum ins Gewicht) — 150 Aufrufe bleiben damit
              deutlich unter 20 Cent je Nutzer und Stunde.
     Dokument  30 Aufrufe/Stunde je Nutzer, unveraendert. Ein Exposé ist
              ein Vorgang, kein Gespraech.

   GETRENNTE ZAEHLER, nicht ein groesserer: wer viele Exposés einliest,
   soll nicht den Sprechlauf blockieren, und umgekehrt. */
const dialogLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: function(req) {
    return req.user && req.user.id ? 'd:' + req.user.id : req.ip;
  },
  message: { error: 'Das waren sehr viele Antworten in einer Stunde. Warte einen Moment — oder hinterlege in den Einstellungen einen eigenen OpenAI-Key, dann gilt die Grenze nicht.' }
});

/**
 * V63.86: GET /credits — KI-Credits-Status für eingeloggten User.
 * Wird von Frontend (Sidebar-Pill, Settings KI-Tab) gepollt.
 */
router.get('/credits', authenticate, async (req, res, next) => {
  try {
    const status = await aiCreditsService.getStatus(req.user.id);
    /* v3318 · KI-Monatsverbrauch als Anteil am Deckel (kein Euro-Betrag fuer Kunden) */
    status.ki_monat = await kiVerbrauch.monatAnzeige(req.user.id);
    res.json(status);
  } catch (e) { next(e); }
});

/**
 * V63.91: POST /credits/demo-purchase — Demo-Kauf von Bonus-Credits.
 *
 * Solange Stripe noch nicht aktiv ist, kann der User über eine "Demo-Kauf"-Aktion
 * Bonus-Credits in Schritten von 5/10/25 hinzufügen. Bewusst limitiert (max 100
 * pro Aufruf, max 200 in Summe Bonus-Credits) damit niemand das ausnutzt.
 *
 * Body: { amount: 5|10|25 }
 * Response: { ok: true, status: <neuer Credit-Status>, demo: true }
 *
 * In Production wird dieser Endpoint später vom Stripe-Webhook ersetzt — die
 * Logik (addBonus) bleibt identisch.
 */
const DEMO_PACK_SIZES = [5, 10, 25];
const DEMO_MAX_BONUS_TOTAL = 200;
router.post('/credits/demo-purchase', authenticate, async (req, res, next) => {
  try {
    const amount = parseInt((req.body || {}).amount, 10);
    if (!DEMO_PACK_SIZES.includes(amount)) {
      return res.status(400).json({
        error: 'Ungültige Paketgröße. Erlaubt: ' + DEMO_PACK_SIZES.join(', ')
      });
    }
    /* v1183: gutgeschrieben werden Marktpreisindikationen, nicht Liter.
       Der Demo-Deckel zaehlt jetzt das Sparguthaben dieser einen Art —
       bonus_credits ist stillgelegt und stuende hier auf undefined,
       `undefined + amount > 200` waere NaN > 200 und damit immer false:
       der Deckel haette lautlos nicht mehr gegriffen. */
    const status = await aiCreditsService.getStatus(req.user.id);
    const bestand = (status.arten && status.arten.mpi && status.arten.mpi.bank) || 0;
    if (bestand + amount > DEMO_MAX_BONUS_TOTAL) {
      return res.status(403).json({
        error: 'Demo-Limit erreicht: max. ' + DEMO_MAX_BONUS_TOTAL + ' Bewertungen gleichzeitig. ' +
               'Aktuell: ' + bestand + '.'
      });
    }
    await aiCreditsService.addKontingent(req.user.id, { mpi: amount }, 'demo:' + amount);
    const updated = await aiCreditsService.getStatus(req.user.id);
    res.json({ ok: true, demo: true, amount: amount, status: updated });
  } catch (e) { next(e); }
});

/**
 * GET /api/v1/ai/status — gibt zurück, ob server-seitige KI verfügbar ist.
 * Frontend nutzt das, um zu entscheiden, ob es den Backend-Endpoint
 * oder die alte Client-seitige KI nutzt.
 *
 * V26: 'available' = true wenn entweder Server-Key da ODER User-Keys akzeptiert werden.
 */
router.get('/status', (req, res) => {
  res.json({
    available: true,                           // Backend nimmt User-Keys an, auch ohne Server-Key
    server_key_configured: Boolean(config.openai.apiKey),
    accepts_user_key: true,
    model: config.openai.defaultModel,
    web_search: true
  });
});

/**
 * POST /api/v1/ai/analyze — Lage-Analyse mit Web-Search.
 *
 * V26: Body kann optional 'userApiKey' enthalten (vom User in den Settings gepflegt).
 * Priorität: Server-Key (.env) > User-Key (Body) > 503-Fehler.
 * User-Keys werden NICHT geloggt.
 */
/* v3318 · Luecke 6: /analyze hatte keinen Ratenbegrenzer (teuerster Einzelaufruf, ~14 ct). */
const analyzeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: (config.ki && config.ki.analyseJeStunde) || 12,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: function (req) { return req.user && req.user.id ? 'a:' + req.user.id : req.ip; },
  message: { error: 'Sehr viele Deal-Analysen in einer Stunde. Bitte einen Moment warten.' }
});
router.post('/analyze', authenticate, analyzeLimiter, plzValidator.middleware, /* V229: PLZ-Halluzinationsschutz */ /* V186: kein requireUnderLimit, AI-Credits ist Wahrheit */ async (req, res, next) => {
  try {
    const payload = req.body || {};
    const userApiKey = typeof payload.userApiKey === 'string' && payload.userApiKey.startsWith('sk-')
      ? payload.userApiKey
      : null;
    // userApiKey aus dem Payload entfernen, damit es nicht an OpenAI als Teil des Prompts geht
    delete payload.userApiKey;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({
        error: 'Kein OpenAI-API-Key verfügbar.',
        message: 'Bitte einen persönlichen OpenAI-Key in den Einstellungen hinterlegen, oder den Admin bitten, einen Server-Key zu konfigurieren.',
        needs_user_key: true
      });
    }

    if (!payload.objekt && !payload.kennzahlen) {
      return res.status(400).json({ error: 'Body muss mindestens "objekt" oder "kennzahlen" enthalten.' });
    }

    // v493-limits: 1 Liter = 1 KI-Analyse (Feature-Matrix 05.06.)
    if (!userApiKey) {
      /* v1183: keine Kontingent-Sperre mehr — diese KI-Hilfe ist im Plan
         enthalten. Frueher stand hier ein 402 gegen den Litertank. */
    }

    /* v947-mbsource: Marktbericht anhaengen, BEVOR der Prompt gebaut wird.
     * objId kommt vom Client, user_id NICHT — die kommt aus dem Token. */
    try {
      const _mb = await _mbHistoryFor(req.user.id, payload.objId);
      if (_mb) payload.marktbericht = _mb;
    } catch (e) { console.warn('[ai] marktbericht attach:', e.message); }
    delete payload.objId;   /* gehoert nicht in den Prompt */

    /* v2009 - HIER STAND `analyze(payload, { userApiKey })`.

       aiOptions (Detailgrad, Tonalitaet, Fokus und Marcels eigene
       Anweisungen bis 500 Zeichen) wurde vom Browser geschickt und
       hier WEGGEWORFEN. `_analyzeStyleSuffix(opts)` im Dienst konnte
       deshalb nie etwas finden. Die Einstellung war im UI sichtbar,
       speicherbar - und ohne Wirkung.

       Wie es geht, steht zwanzig Zeilen weiter unten in /ai/lage:
       herausziehen, aus dem Payload loeschen (sie gehoeren nicht in
       den Prompt-Text), als zweites Argument uebergeben. */
    /* v2013 - die Fotos gehoeren NICHT in den Prompt-Text (sie waeren
       dort 1,8 MB base64), sondern als eigene Bildteile an das Modell.
       Deshalb hier heraus und als Option weiter. */
    const fotos = Array.isArray(payload.fotos)
      ? payload.fotos.filter(function (x) { return typeof x === 'string' && x.indexOf('data:image') === 0; }).slice(0, 4)
      : [];
    delete payload.fotos;

    const aiOptions = (payload.aiOptions && typeof payload.aiOptions === 'object')
      ? payload.aiOptions : null;
    delete payload.aiOptions;

    /* v2019b - Marcels eigenes Wissen aus den Einstellungen gehoert
       in denselben Block wie das Projektwissen, nur getrennt
       ueberschrieben. Faellt die Abfrage aus, bleibt der Basisblock. */
    const wissensblock = await require('../services/projektwissen').blockFuer(req.user.id);
    const result = await openaiService.analyze(payload, { userApiKey, aiOptions, fotos, wissensblock });

    // V63.86: Nach erfolgreicher Analyse Credits abziehen (nur wenn Server-Key benutzt wurde)
    if (!userApiKey) {
      try {
        await aiCreditsService.logExtract(req.user.id, 'analyze'); /* v1183: im Plan enthalten */
      } catch (e) {
        console.warn('[ai/analyze] Credits consume failed:', e.message);
      }
    }

    try {
      await usageService.incrementUsage(req.user.id, 'ai_analysis');
    } catch (e) {
      console.warn('Usage tracking failed:', e.message);
    }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') {
      return res.status(503).json({
        error: err.message,
        needs_user_key: true
      });
    }
    if (err.status === 401) {
      return res.status(401).json({
        error: err.message,
        key_source: err.keySource,
        needs_user_key: err.keySource === 'user'
      });
    }
    if (err.status) {
      return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    }
    next(err);
  }
});

/**
 * POST /api/v1/ai/lage — Lage-Bewertung (Makro + Mikro) für eine Adresse.
 * V36: Kompaktes Gimmick — kurze Bewertung mit Score je Aspekt.
 *
 * Body: { adresse: "Dresdenstraße 116, 32052 Herford", plz, ort, str, hnr }
 * Response: { makro: {score, label, text, factors[]}, mikro: {...} }
 */
router.post('/lage', authenticate, plzValidator.middleware, /* V229: PLZ-Halluzinationsschutz */ /* V186: kein requireUnderLimit, AI-Credits ist Wahrheit */ async (req, res, next) => {
  try {
    const payload = req.body || {};
    const userApiKey = typeof payload.userApiKey === 'string' && payload.userApiKey.startsWith('sk-')
      ? payload.userApiKey
      : null;
    delete payload.userApiKey;

    // V51: Determinismus + Stil aus dem Body extrahieren
    const aiOptions = payload.aiOptions && typeof payload.aiOptions === 'object'
      ? payload.aiOptions
      : null;
    delete payload.aiOptions;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({
        error: 'Kein OpenAI-API-Key verfügbar.',
        needs_user_key: true
      });
    }
    if (!payload.adresse && !payload.ort) {
      return res.status(400).json({ error: 'Body muss "adresse" oder "ort" enthalten.' });
    }

    // V63.86: Credits-Pre-Check
    if (!userApiKey) {
      /* v1183: keine Kontingent-Sperre mehr — diese KI-Hilfe ist im Plan
         enthalten. Frueher stand hier ein 402 gegen den Litertank. */
    }

    const result = await openaiService.analyzeLage(payload, { userApiKey, aiOptions });

    // V63.86: Credits abziehen
    if (!userApiKey) {
      try { await aiCreditsService.logExtract(req.user.id, 'lage'); } catch (e) {} /* v1183: im Plan enthalten */
    }

    try {
      await usageService.incrementUsage(req.user.id, 'ai_analysis');
    } catch (e) {
      console.warn('Usage tracking failed:', e.message);
    }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') {
      return res.status(503).json({ error: err.message, needs_user_key: true });
    }
    if (err.status === 401) {
      return res.status(401).json({
        error: err.message,
        key_source: err.keySource,
        needs_user_key: err.keySource === 'user'
      });
    }
    if (err.status) {
      return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    }
    next(err);
  }
});

/**
 * V38: POST /api/v1/ai/ds2-suggest — KI-Vorschläge für Investor-Score-Felder.
 *
 * Body:
 *   fields: ["ds2_zustand", "ds2_energie", ...]   — welche Felder
 *   fieldSpecs: { fieldId: { label, values?, type, ... } }  — Enum-Optionen pro Feld
 *   context: { adresse, ort, baujahr, kaufpreis, ... }      — Objekt-Context
 *
 * Response: { suggestions: { fieldId: { value, reasoning } } }
 */
/* ══════════════════════════════════════════════════════════════════════
   v1374 (B21) · DIE QUICK-CHECK-ANALYSE LAEUFT UEBER DEN SERVER
   ══════════════════════════════════════════════════════════════════════
   Punkt B21: `quickcheck-app.html` rief `api.openai.com` DIREKT aus dem
   Browser auf - mit einem Schluessel, den der Nutzer in ein Feld tippt.
   Drei Dinge waren daran falsch:

     1. der Prompt stand im Klartext im ausgelieferten HTML
     2. der Weg lief am Backend vorbei - an jeder Zaehlung, jedem Limit
        und jedem Protokoll
     3. ein API-Schluessel lag im Browserspeicher

   Der Prompt steht jetzt hier. Er ist derselbe wie vorher - bewusst:
   dieser Umbau soll den WEG aendern, nicht das ERGEBNIS. Wer ihn
   spaeter verbessert, tut das an einer Stelle.

   WARUM EIN EIGENER ENDPUNKT UND NICHT /analyze: der Quick-Check hat ein
   anderes Datenformat (flache Eingaben statt Objektstruktur) und
   erwartet eine andere Antwort (verdict/negotiate/pros/cons/opinion
   statt der sieben Textbloecke). Beides in einen Endpunkt zu zwingen
   haette eine Weiche gebraucht, die mit der Zeit zur zweiten Logik wird.
   ══════════════════════════════════════════════════════════════════════ */
router.post('/quickcheck-analyse', authenticate, dialogLimiter, async (req, res, next) => {
  try {
    const p = req.body || {};
    const userApiKey = typeof p.userApiKey === 'string' && p.userApiKey.startsWith('sk-')
      ? p.userApiKey : null;

    const z = (v) => (v == null || v === '' ? null : Number(String(v).replace(',', '.')));
    const eur = (v) => (v == null ? '?' : Math.round(v).toLocaleString('de-DE'));

    const i = p.inputs || {};
    const k = p.kpi || {};
    const avm = p.avm || null;

    if (!z(i.kp) || !z(i.nkm)) {
      return res.status(400).json({ error: 'kp_oder_nkm_fehlt' });
    }

    /* ══ v1951 · MARKTZINSEN AUS DER ECHTEN QUELLE ══════════════════════
       Marcel am 07.10.2026: die Heuristik soll "auch unser Projektwissen
       mit uebernehmen", und zur Marktpreisindikation gehoert der Zins, zu
       dem man heute finanziert. Ohne ihn kann die KI nicht sagen, ob die
       eingegebenen 3,5 % guenstig oder teuer sind - sie haette nur die
       Zahl des Nutzers und keinen Massstab.

       GEHOLT WIRD SERVERSEITIG, nicht vom Browser: der Satz ist eine
       Tatsachenbehauptung im Bericht. Was der Client schickt, kann er
       auch erfunden haben.

       `getCurrentRates()` statt `getMarketContext()`: letzteres liefert
       EZB-LEITZINSEN (MRR, EURIBOR 3M) - das ist nicht der Satz, zu dem
       jemand ein Haus finanziert. `getCurrentRates()` fuehrt die vier
       Zinsbindungs-Koerbe der Bundesbank (variabel, 1-5, 5-10, ueber 10),
       also genau die Groesse, die neben Marcels Eingabe gehoert.

       > WENN DIE QUELLE AUSFAELLT, FAELLT DIE ZEILE WEG. `fallback_used`
       > nennt die Koerbe, die auf den statischen Wert zurueckgefallen
       > sind; steht der benutzte Korb darin, kommt KEIN Satz in den
       > Prompt. Ein statischer Wert von Februar 2026, als "aktueller
       > Marktzins" angekuendigt, waere eine Behauptung - und ein Notnagel,
       > der den Ausfall zudeckt, ist schlimmer als die Luecke.
       > Auf Prod am 07.10.2026 gemessen: `fallback_used: []`, Quelle
       > bundesbank, Werte 4,40 / 4,03 / 3,81 / 4,04 %.

       Ein Fehlschlag darf die Analyse nicht verhindern - deshalb try/catch
       und weiter ohne die Zeile. */
    let zinsSatz = null;
    try {
      const mr = await marketRatesService.getCurrentRates();
      /* Der Korb richtet sich nach der Zinsbindung.
         GEMESSEN am 07.10.2026: der Quick-Check ERHEBT keine Zinsbindung
         (kein Feld in quickcheck-app.html). `bind` ist heute also immer
         null und der Korb immer "5 bis 10 Jahre" - der haeufigste Fall im
         Wohnungskauf. Die Staffelung steht hier trotzdem, damit sie traegt,
         sobald das Feld kommt; sie ist VORRAT, nicht verdrahtet. Wer sie
         fuer aktiv haelt, sucht spaeter den Fehler an der falschen Stelle. */
      const bind = z(i.zinsbindung);
      const korb = bind == null ? '5_10'
        : bind <= 1 ? 'var'
        : bind <= 5 ? '1_5'
        : bind <= 10 ? '5_10' : 'over10';
      const wert = mr && mr.rates ? mr.rates[korb] : null;
      const ersetzt = mr && Array.isArray(mr.fallback_used) && mr.fallback_used.indexOf(korb) >= 0;
      if (wert != null && !ersetzt) {
        zinsSatz = {
          wert: wert,
          korb: (mr.labels && mr.labels[korb]) || korb,
          quelle: (mr.sourceInfo && mr.sourceInfo.name) || mr.source || 'unbekannt',
          /* `asOf` ist ein Date-Objekt. Direkt verkettet landet es als
             "Sat Aug 01 2026 00:00:00 GMT+0000 (Coordinated Universal Time)"
             im deutschen Prompt - gemessen im Container, nicht geraten.
             Deshalb MM.JJJJ: die Bundesbank-Statistik ist monatlich und
             laeuft dem Stichtag zwei Monate nach, ein Tagesdatum waere
             genauer, als die Zahl ist. */
          stand: (function (d) {
            if (!d) return null;
            var t = (d instanceof Date) ? d : new Date(d);
            if (isNaN(t.getTime())) return String(d);
            /* UTC-Getter, nicht die oertlichen: der Stichtag kommt als
               UTC-Zeitstempel, und `getMonth()` haette ihn am Monatsende
               in den FOLGEmonat gekippt (gemessen: 31.12. 23:00 UTC wurde
               unter CET zu 01.2027). Der Server laeuft auf UTC, ein
               Entwicklerrechner nicht - der Fehler waere nur hier
               aufgefallen, nicht dort. */
            return String(t.getUTCMonth() + 1).padStart(2, '0') + '.' + t.getUTCFullYear();
          })(mr.asOf)
        };
      }
    } catch (e) {
      console.warn('[v1951 qc-analyse] Marktzins nicht verfuegbar: ' + e.message);
    }

    /* Der Prompt. Frueher stand er in quickcheck-app.html ab Zeile 5299. */
    const prompt = [
      /* v2227b · „im Du": gemessen schrieb die Analyse „Ihrer Zielvorgabe",
         die App duzt überall */
      'Du bist ein Immobilien-Investment-Experte. Analysiere diesen Deal auf Deutsch und sprich den Nutzer mit "du" an (nie "Sie"/"Ihr").',
      '',
      'Eingaben:',
      '- Objekt: ' + (i.objektart || '?') + ' in ' + (i.plz || '?') + ' ' + (i.ort || '')
        + ', ' + (i.wfl || '?') + ' m2, Bj. ' + (i.bj || '?'),
      '- Kaufpreis: ' + eur(z(i.kp)) + ' EUR',
      '- Nettokaltmiete: ' + (i.nkm || '?') + ' EUR/Mon',
      '- Hausgeld: ' + (i.hg || '?') + ' EUR/Mon',
      '- Eigenkapital: ' + eur(z(i.ek)) + ' EUR, Zins: ' + (i.zins || '?')
        + ' %, Tilgung: ' + (i.tilg || '?') + ' %',
      '',
      'Berechnete Kennzahlen: Bruttomietrendite ' + (k.bmr != null ? k.bmr : '?')
        + ' %, Nettomietrendite ' + (k.nmr != null ? k.nmr : '?')
        + ' %, Eigenkapitalrendite ' + (k.ekr != null ? k.ekr : '?')
        + ' %, Cashflow ' + (k.cfMon != null ? k.cfMon : '?') + ' EUR/Mon',
      'Score: ' + (p.score != null ? p.score : '?') + '/100'
        + (p.label ? ' (Stufe: ' + p.label + ')' : ''),
      /* v1946 · DAS URTEIL IST SCHON GEFAELLT.
         Es kommt aus `qc-heuristik.js` — demselben Kern, den der
         Quick-Check-Tab und der Telegram-Bot benutzen. Die KI ordnet ein,
         sie urteilt nicht noch einmal. */
      p.urteil
        ? 'Gerechnetes Urteil (gilt, nicht widersprechen): ' + p.urteil
          + (p.urteil_text ? '\n  Begruendung: ' + p.urteil_text : '')
        : '',
      /* ══ v1951 · DIE LAGE STAND IM DATENSATZ UND NIE IM PROMPT ═══════
         Hier wurde `avm.scoreLocation` gelesen. Gemessen am 07.10.2026
         gibt es dieses Feld nur in EINEM Testdatensatz
         (quickcheck-app.html:4496). Der echte Eintrag des
         DealPilot-Bewertungswegs traegt `scoreMacro` und `scoreMicro`
         (dort gesetzt aus `d.macro/10` und `d.micro/10`).

         **Die Lage-Zeile ist also praktisch nie entstanden** - und drei
         Zeilen weiter unten verbot der Prompt, etwas ueber die Lage zu
         sagen. Beides zusammen heisst: die KI DURFTE nichts zur Lage
         sagen und HAETTE auch nichts gewusst. Genau das hat Marcel
         beanstandet.

         > Der Datensatz war die ganze Zeit vollstaendig: der Quick-Check
         > schickt `_avmResults[0]` KOMPLETT (quickcheck-app.html:5625).
         > Es fehlte kein Feld, es wurde das falsche gelesen. **Ein
         > Feldname, der nur im Testdatensatz existiert, faellt beim
         > Gegenlesen nicht auf - er sieht richtig aus und trifft nie.**

         `scoreLocation` bleibt als erster Griff stehen, damit der
         Testdatensatz weiter funktioniert; danach Makro und Mikro.
         Einheiten ausgeschrieben: die Scores stehen auf 0-10, die
         Marktmiete ist eine MONATSmiete (nicht EUR/m2 - der Feldname
         `marktmieteCold` sagt das nicht). */
      avm && (avm.marktwert || avm.scoreMacro != null || avm.scoreMicro != null)
        ? [
            '',
            'Marktdaten eines unabhaengigen Bewertungspartners:',
            avm.marktwert ? '- Marktwert: ' + eur(z(avm.marktwert)) + ' EUR' : '',
            avm.marktmieteCold ? '- Marktmiete: ' + eur(z(avm.marktmieteCold)) + ' EUR/Monat' : '',
            avm.scoreLocation != null ? '- Lage: ' + avm.scoreLocation + ' von 10' : '',
            avm.scoreMakro != null || avm.scoreMacro != null
              ? '- Makrolage (Stadt/Region): ' + (avm.scoreMacro != null ? avm.scoreMacro : avm.scoreMakro) + ' von 10' : '',
            avm.scoreMicro != null ? '- Mikrolage (Stadtteil, Umfeld): ' + avm.scoreMicro + ' von 10' : '',
            avm.wertentwicklung != null ? '- Wertentwicklung: ' + avm.wertentwicklung + ' % pro Jahr' : ''
          ].filter(Boolean).join('\n')
        : '',
      /* ══ v1959 · DIE ZIELRENDITE DER LAGEKLASSE ═══════════════════════
         Marcel: „je nachdem was man auswaehlt, zum Beispiel A-Lage und da
         moechte ich 8 Prozent, dann geht im Quick-Check in unsere
         Bewertung mit ein, um wie viel ich den Kaufpreis verhandeln muss."

         Die Zahl ist NICHT nachgerechnet: `p.urteil_text` traegt den
         Zielpreis schon, gerechnet von `qc-heuristik.js`. Hier steht nur,
         WORAUF er sich bezieht - sonst liest die KI einen Zielpreis ohne
         Begruendung und erfindet sich eine.

         Der ABSTAND wird gebildet, nicht die Rendite: aus Kaufpreis und
         Jahresmiete, beides steht oben. Das ist keine neue Zahl im Sinne
         des Verbots weiter unten, sondern dieselbe in Prozent - und sie
         kommt vom Server, nicht vom Modell. */
      (function () {
        const zb = p.zielBmr == null ? null : Number(String(p.zielBmr).replace(',', '.'));
        if (zb == null || !isFinite(zb) || zb <= 0) return '';
        const kl = i.lageklasse ? String(i.lageklasse).toUpperCase() : null;
        const nkmJahr = (z(i.nkm) || 0) * 12;
        const kp = z(i.kp) || 0;
        const ist = (kp > 0) ? (nkmJahr / kp * 100) : null;
        return '\nDeine Zielvorgabe: ' + (kl ? kl + '-Lage, ' : '')
          + 'Ziel-Bruttomietrendite ' + zb.toString().replace('.', ',') + ' %'
          + (ist != null ? ' (dieses Objekt liegt bei '
              + ist.toFixed(2).replace('.', ',') + ' %)' : '');
      })(),
      /* ══ v2237 · DER MARKTWERT GEHT MIT ══════════════════════════════
         Marcel 14.10.2026: „die Bewertung soll aussagekräftig sein - nach
         eigenen Kriterien und auch darüber. Die Wohnung, bei der die
         Lageklasse nicht passte, aber der Kauf trotzdem sinnvoll ist."
         Gemessen vorher: die DealPilot-Marktbewertung erreichte die KI nie
         (`avm` ist nur der externe Bewertungspartner) - am Rundgang-Objekt
         (139.000 EUR, Marktwert Ø 189.000 EUR) sagte die Analyse nur „kein
         Kauf". Der Abstand wird HIER gebildet, nicht vom Modell. */
      (function () {
        const m = p.markt || null;
        const mw = m ? z(m.marktwert) : null;
        const kp = z(i.kp) || 0;
        if (!mw || mw <= 0 || !kp) return '';
        const ab = z(m.abschlag_pct);
        const diff = mw - kp, pct = Math.round(diff / kp * 100);
        return '\nDealPilot-Marktbewertung (gewaehlte Spanne: ' + (m.spanne || 'Ø') + '):'
          + '\n- Durchschnitt der Gegend (aus Angeboten, kein Verkehrswert): ' + eur(mw) + ' EUR'
          + (m.low && m.high ? ' (Spanne ' + eur(z(m.low)) + ' bis ' + eur(z(m.high)) + ' EUR)' : '')
          + (ab != null ? '\n- bereits abgezogen: ' + String(ab).replace('.', ',') + ' % Abschlag auf Angebotspreise'
              + (m.angebot ? ' (Angebotsniveau ' + eur(z(m.angebot)) + ' EUR)' : '') : '')
          + '\n- Kaufpreis gegen den Durchschnitt der Gegend: ' + (diff >= 0 ? '+' : '') + eur(diff) + ' EUR ('
          + (pct >= 0 ? '+' : '') + pct + ' %) - ' + (diff >= 0 ? 'Kaufpreis UNTER dem Durchschnitt der Gegend' : 'Kaufpreis UEBER dem Durchschnitt der Gegend')
          /* marktvergleich-1 · Marcel 07.12.2026: ohne Verkehrswert nie Marktwert sagen */
          + '\n- Nenne diesen Abstand nur als Abstand zum Durchschnitt der Gegend, nie als Abstand zum Marktwert oder Verkehrswert.';
      })(),
      /* v1951: der Massstab fuer den eingegebenen Zins. Nur wenn echt. */
      zinsSatz
        ? '\nMarktzins zum Vergleich: ' + zinsSatz.wert + ' % fuer Zinsbindung '
          + zinsSatz.korb + ' (Quelle: ' + zinsSatz.quelle
          + (zinsSatz.stand ? ', Stand ' + zinsSatz.stand : '') + ')'
        : '',
      '',
      'Antworte ALS JSON (keine Markdown-Codebloecke, nur reines JSON):',
      '{',
      '  "negotiate": "konkrete Verhandlungsempfehlung mit Prozent",',
      '  "pros": ["Punkt 1", "Punkt 2", "Punkt 3", "Punkt 4"],',
      '  "cons": ["Punkt 1", "Punkt 2", "Punkt 3"],',
      '  "opinion": "Sachliche Experten-Meinung in 3-4 Saetzen"',
      '}',
      '',
      /* v2227 · Marcel 14.10.2026: oben stand „Starker Kauf", und der
         Verhandlungsrat begann direkt mit „Eine Verhandlungsstrategie von
         3-5 % Nachlass" - ohne Bruecke wirkt das wie ein Widerspruch. */
      'Zum Feld "negotiate":',
      '- Lautet das gerechnete Urteil "Starker Kauf", beginnt "negotiate" mit der',
      '  Bestaetigung, dass es ein guter Deal ist, und nennt dann den GRUND,',
      '  warum Verhandeln trotzdem sinnvoll ist (z. B. Zins ueber Marktzins,',
      '  hohes Hausgeld) - erst danach die Prozent-Empfehlung. Begruende den',
      '  guten Deal mit den Kennzahlen, nicht mit "dem Urteil" oder "dem Score".',
      '- Beginnt das Urteil mit "Nicht kaufen", empfiehlst du keinen Kauf zum jetzigen',
      '  Preis, sondern nennst den Preis aus der Begruendung oben.',
      '',
      /* v2237 · zwei Sichten */
      'Bewerte in ZWEI Sichten, beide gehoeren in die Antwort:',
      '1. Nach dem Massstab des Nutzers (Zielrendite seiner Lageklasse, seine',
      '   Mindestwerte) - hier gilt das gerechnete Urteil.',
      '2. Darueber hinaus: steht oben eine DealPilot-Marktbewertung, ordne den',
      '   Kaufpreis gegen den realistischen Marktwert ein. Liegt er deutlich',
      '   DARUNTER, ist das ein eigener Pro-Punkt (Wertpuffer ab dem ersten Tag)',
      '   und gehoert in "opinion": der Kauf kann als Substanzkauf sinnvoll sein,',
      '   auch wenn die Rendite nicht zum Massstab passt. Liegt er DARUEBER, ist',
      '   das ein Contra-Punkt. Nenne den Betrag von oben, rechne nichts neu.',
      '   Sie heisst "DealPilot-Marktbewertung" (eine Indikation, kein Gutachten) -',
      '   NICHT "unabhaengige Bewertung" und nicht "Experten".',
      '',
      /* v1946 · DIESELBEN VERBOTE WIE IN services/bewertungsText.js.
         Jedes hat einen gemessenen Vorfall hinter sich; der erste und
         der letzte sind der Grund fuer dieses Paket. */
      'Was du NICHT darfst:',
      '- Der STUFE oder dem gerechneten URTEIL widersprechen. Steht dort',
      '  "Solide", schreibst du nicht "zu schwach". Siehst du einen Grund',
      '  dagegen, nenne den Grund - das Urteil bleibt stehen.',
      '- Eine neue Zahl bilden. Nicht ueberschlagen, nicht umrechnen, nicht',
      '  hochrechnen. Nur die Zahlen oben.',
      /* v1951: das Verbot bleibt - aber jetzt STEHT oben etwas zur Lage,
          wenn Marktdaten vorliegen. Vorher war es ein Verbot ohne
          Grundlage: die Lage-Zeile entstand nie (falscher Feldname), und
          die KI durfte deshalb zur Lage gar nichts sagen. */
      '- Etwas ueber LAGE, ZUSTAND oder AUSSTATTUNG behaupten, das oben',
      '  nicht steht. Stehen Makro- und Mikrolage oben, DARFST du sie',
      '  einordnen - aber nur sie, und ohne eigene Note daraus zu machen.',
      '  "Attraktiv durch die Lage" ohne Zahl oben ist erfunden, auch wenn',
      '  es harmlos klingt.',
      '- Die Zielrendite bewerten. Sie ist die Vorgabe des Nutzers, nicht',
      '  dein Urteil. Du sagst, wie weit das Objekt davon entfernt ist -',
      '  nicht, ob die Vorgabe klug ist.',
      '- Den Marktzins als Empfehlung ausgeben. Er ist ein Vergleichswert:',
      '  du darfst sagen, ob der eingegebene Zins darueber oder darunter',
      '  liegt, aber keinen Zins vorschlagen und keine Finanzierung raten.',
      '- Einen Bewertungsanbieter beim Namen nennen. Er heisst',
      '  "unabhaengiger Bewertungspartner".'
    ].filter(Boolean).join('\n');

    const roh = await openaiService.callOpenAI(prompt, {
      userApiKey,
      maxTokens: 900,
      temperature: 0.5
    });

    const ergebnis = openaiService.extractJson(roh && roh.text ? roh.text : roh);
    if (!ergebnis) return res.status(502).json({ error: 'antwort_nicht_lesbar' });

    res.json({ analyse: ergebnis });
  } catch (e) {
    next(e);
  }
});

router.post('/ds2-suggest', authenticate,
 /* V186: kein requireUnderLimit, AI-Credits ist Wahrheit */ async (req, res, next) => {
  try {
    const payload = req.body || {};
    const userApiKey = typeof payload.userApiKey === 'string' && payload.userApiKey.startsWith('sk-')
      ? payload.userApiKey
      : null;
    delete payload.userApiKey;

    // V51: Determinismus + Stil
    const aiOptions = payload.aiOptions && typeof payload.aiOptions === 'object'
      ? payload.aiOptions
      : null;
    delete payload.aiOptions;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({
        error: 'Kein OpenAI-API-Key verfügbar.',
        needs_user_key: true
      });
    }

    if (!Array.isArray(payload.fields) || payload.fields.length === 0) {
      return res.status(400).json({ error: 'Body muss "fields" als Array enthalten.' });
    }
    if (!payload.context || (!payload.context.ort && !payload.context.adresse)) {
      return res.status(400).json({ error: 'Body muss "context.ort" oder "context.adresse" enthalten.' });
    }

    // V63.86: Credits-Check (DS2-Suggest = halber Credit, mindestens 1)
    if (!userApiKey) {
      /* v1183: keine Kontingent-Sperre mehr — diese KI-Hilfe ist im Plan
         enthalten. Frueher stand hier ein 402 gegen den Litertank. */
    }

    /* v2500 · Die Pilot-Mietpreis-Analyse bekommt belegte Vergleichswerte
       (Marktbericht, Zensus 2022, Regionaldatenbank) - serverseitig
       gesammelt, user_id aus dem Token. objId gehoert nicht in den Prompt.
       Ein Fehlschlag darf die Analyse nicht verhindern. */
    let _belege = null;
    const _ctx = payload.context || {};
    if (payload.fields.indexOf('ds2_marktmiete') >= 0 || payload.fields.indexOf('ds2_mietausfall') >= 0) {
      try {
        _belege = await mietBelegeService.sammeln({
          userId: req.user.id, objId: typeof payload.objId === 'string' ? payload.objId.slice(0, 120) : null,
          plz: _ctx.plz, ort: _ctx.ort, baujahr: _ctx.baujahr, wflJeWohnung: _ctx.wfl_je_wohnung,
          istQm: (Number(_ctx.nettokaltmiete) > 0 && Number(_ctx.wohnflaeche) > 0) ? Number(_ctx.nettokaltmiete) / Number(_ctx.wohnflaeche) : null
        });
        if (_belege) payload.mietbelege = _belege;
      } catch (e) { console.warn('[v2500 ds2-suggest] Belege nicht verfuegbar: ' + e.message); }
    }
    delete payload.objId;

    const result = await openaiService.suggestDs2Fields(payload, { userApiKey, aiOptions });
    if (_belege && result && typeof result === 'object') result.belege = _belege;

    if (!userApiKey) {
      try { await aiCreditsService.logExtract(req.user.id, 'ds2-suggest'); } catch (e) {} /* v1183: im Plan enthalten */
    }
    try {
      await usageService.incrementUsage(req.user.id, 'ai_analysis');
    } catch (e) {
      console.warn('Usage tracking failed:', e.message);
    }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') {
      return res.status(503).json({ error: err.message, needs_user_key: true });
    }
    if (err.status === 401) {
      return res.status(401).json({ error: err.message, needs_user_key: err.keySource === 'user' });
    }
    if (err.status) {
      return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    }
    next(err);
  }
});

/**
 * V38: POST /api/v1/ai/extract-expose — Strukturdaten aus Exposé-Text extrahieren.
 * V63.91: KEIN requireUnderLimit/Credit-Verbrauch mehr — Datenextraktion ist
 *         ein Hilfsschritt vor der Investitionsanalyse, nicht die Analyse selbst.
 *         User soll sein Objekt importieren können auch ohne KI-Credits.
 *         Marcels Bug: Extract scheiterte weil ai_analyses_monthly aufgebraucht war.
 *
 * Body:
 *   text: string (PDF-extrahierter Text, max ~12k Zeichen)
 *
 * Response: { extracted: { adresse, plz, ort, kaufpreis, wohnflaeche, baujahr, ... } }
 */
router.post('/extract-expose', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { text: _rohText, userApiKey: rawUserKey } = req.body || {};
    const text = schwaerzen.schwaerze(_rohText).text;   /* v2210: Personendaten vor dem Versand schwaerzen */
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    }
    if (!text || typeof text !== 'string' || text.length < 50) {
      return res.status(400).json({ error: 'Body muss "text" enthalten (mindestens 50 Zeichen).' });
    }

    const result = await openaiService.extractExpose(text, { userApiKey });
    // V63.91: kein consume()-Call mehr — Extraktion zählt nicht als KI-Analyse.
    // Wir loggen es aber als "extract" damit Marcel im Admin sehen kann was läuft.
    try {
      if (aiCreditsService && typeof aiCreditsService.logExtract === 'function') {
        await aiCreditsService.logExtract(req.user.id, 'extract-expose');
      }
    } catch (e) { /* nicht kritisch */ }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/* v3660 · POST /api/v1/ai/extract-zustand-bilder — Zustand je Gewerk aus Objektfotos (bis 8,
   im Browser verkleinert). Kein Credit wie die Exposé-Auslese, aber im KI-Monatsdeckel
   (Gruppe Dokument-Auswertungen, services/kiVerbrauch.js). */
router.post('/extract-zustand-bilder', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { fotos, baujahr, userApiKey: rawUserKey } = req.body || {};
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;
    if (!config.openai.apiKey && !userApiKey) return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    const liste = Array.isArray(fotos) ? fotos.filter((f) => typeof f === 'string' && f.indexOf('data:image') === 0 && f.length < 1500000).slice(0, 8) : [];
    if (!liste.length) return res.status(400).json({ error: 'Body muss "fotos" (data:image…) enthalten.' });
    const result = await openaiService.zustandAusBildern(liste, { userApiKey, baujahr: Number(baujahr) > 1500 ? Number(baujahr) : null });
    try { if (aiCreditsService && typeof aiCreditsService.logExtract === 'function') await aiCreditsService.logExtract(req.user.id, 'extract-zustand-bilder'); } catch (e) {}
    res.json(result);
  } catch (err) {
    if (err.code === 'KI_KONTINGENT') return res.status(429).json({ error: err.message, code: 'KI_KONTINGENT' });
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/* v3202 · POST /api/v1/ai/extract-paket — Exposé mit mehreren Objekten (Portfolio/Paket), je Objekt
   mit Einheiten. Kein Credit (Extraktion), Text geschwärzt wie extract-expose. */
router.post('/extract-paket', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { text: _rohText } = req.body || {};
    if (!config.openai.apiKey) return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.' });
    if (!_rohText || typeof _rohText !== 'string' || _rohText.length < 200) return res.status(400).json({ error: 'Body muss "text" enthalten.' });
    const text = schwaerzen.schwaerze(_rohText.slice(0, 240000)).text;
    const result = await openaiService.extractPaket(text, {});
    try { if (aiCreditsService && typeof aiCreditsService.logExtract === 'function') await aiCreditsService.logExtract(req.user.id, 'extract-paket'); } catch (e) {}
    res.json(result);
  } catch (err) {
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/**
 * v1678: POST /api/v1/ai/extract-dokument
 *
 * Nimmt den Text EINES Dokuments, erkennt die Art selbst und liest sie
 * mit dem passenden Schema aus. Neun Arten: Grundbuch, Kataster,
 * Kaufvertrag, WEG-Protokoll, BORIS, Verkehrswertgutachten, RNDG,
 * Kaufpreisaufteilung, Marktbericht.
 *
 * Body: { text, dateiname?, typ? }
 *   `typ` überstimmt die Erkennung — der Nutzer soll korrigieren können,
 *   was die Stichwortsuche falsch einsortiert.
 *
 * Erkennt die Route nichts Sicheres, wird NICHT geraten: sie gibt die
 * Kandidaten zurück und lässt den Nutzer wählen. Ein falsches Schema
 * liest stillschweigend falsche Felder.
 *
 * Wie extract-expose: kein Credit-Verbrauch (Extraktion ≠ Analyse).
 */
router.post('/extract-dokument', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { text: _rohText, dateiname, typ: typWunsch, userApiKey: rawUserKey } = req.body || {};
    const text = schwaerzen.schwaerze(_rohText).text;   /* v2210: Personendaten vor dem Versand schwaerzen */
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    }
    if (!text || typeof text !== 'string' || text.length < 50) {
      return res.status(400).json({ error: 'Body muss "text" enthalten (mindestens 50 Zeichen).' });
    }

    const erkannt = dokumentSchemas.klassifiziere(text, dateiname || '');
    const typ = (typWunsch && dokumentSchemas.SCHEMATA[typWunsch]) ? typWunsch : erkannt.typ;

    if (!typ) {
      return res.json({
        success: false,
        unklar: true,
        error: 'Dokumentart nicht sicher erkannt.',
        erkannt: erkannt,
        auswahl: dokumentSchemas.typenListe()
      });
    }

    /* v3016 · persoenliche Unterlagen eines Mieters: erkannt, nicht ausgelesen */
    if (typ === 'mieter_unterlagen') {
      return res.json({ success: false, gesperrt: true, typ: typ, label: 'Persönliche Unterlagen eines Mieters',
        error: 'Persönliche Unterlagen eines Mieters (z. B. Bescheide, Zahlungsbestätigungen) werden nicht ausgelesen — sie gehören nicht zum Objekt.' });
    }
    const result = await openaiService.extractDokument(text, typ, { userApiKey });
    /* v3016 · weitere Dokumente im selben PDF (z. B. Flurkarte + Energieausweis) */
    if (!typWunsch && result && result.success) {
      const weitere = dokumentSchemas.weitereTypen(text, dateiname || '', typ);
      result.weitere = [];
      for (const w of weitere) {
        try { const r2 = await openaiService.extractDokument(text, w, { userApiKey }); if (r2 && r2.success) result.weitere.push(r2); } catch (e) { /* ein Teil darf fehlen */ }
      }
    }
    /* v3150 · Marcel 03.11.2026: der Name des Mieters wird ausgelesen, aber NICHT an die KI geschickt -
       Regeln auf dem rohen Text hier auf dem Server (services/mieterName.js), die KI sah nur den geschwärzten. */
    try {
      [result].concat(Array.isArray(result && result.weitere) ? result.weitere : []).forEach(function (r) {
        if (r && r.success && r.typ === 'mietvertrag' && r.extracted && typeof r.extracted === 'object') {
          const mn = mieterAusText(_rohText);
          if (mn) r.extracted.mieter_name = { name: mn.name, sicher: mn.sicher, herkunft: 'aus dem Vertrag gelesen, ohne KI' };
        }
      });
    } catch (e) { /* nur Zusatz */ }
    result.erkennung = {
      typ: erkannt.typ,
      sicherheit: erkannt.sicherheit,
      ueberstimmt: !!(typWunsch && typWunsch !== erkannt.typ)
    };
    try {
      if (aiCreditsService && typeof aiCreditsService.logExtract === 'function') {
        await aiCreditsService.logExtract(req.user.id, 'extract-dokument:' + typ);
      }
    } catch (e) { /* nicht kritisch */ }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/* v3016 · Seiten lesen und Gesamtauswertung. Eigener Zaehler: ein Paket mit 15 PDFs
   braucht schnell 30 Seitenaufrufe, der extractLimiter (30/h) war dafuer nicht gebaut. */
const seitenLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false,
  keyGenerator: function (req) { return req.user && req.user.id ? 'u:' + req.user.id : req.ip; },
  message: { error: 'Zu viele Seiten in der letzten Stunde. Bitte später erneut versuchen.' }
});

router.post('/seiten-lesen', authenticate, seitenLimiter, async (req, res, next) => {
  try {
    const { bilder, userApiKey: rawUserKey } = req.body || {};
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;
    if (!config.openai.apiKey && !userApiKey) return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    const liste = Array.isArray(bilder) ? bilder.filter(function (b) { return typeof b === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(b); }) : [];
    if (!liste.length || liste.length > 4) return res.status(400).json({ error: '1 bis 4 Seitenbilder (data:image/…) erwartet.' });
    const text = await openaiService.seitenLesen(liste, { userApiKey });
    res.json({ success: true, text: schwaerzen.schwaerze(text).text });
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

router.post('/dokumente-auswerten', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { dokumente, objekt, vorher, vorherDokumente, userApiKey: rawUserKey } = req.body || {};   /* v3017 · vorher: Nachreichen */
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;
    if (!config.openai.apiKey && !userApiKey) return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    if (!Array.isArray(dokumente) || !dokumente.length) return res.status(400).json({ error: 'Keine Dokumente übergeben.' });
    const r = await openaiService.dokumenteAuswerten(dokumente, objekt || {}, { userApiKey, vorher: vorher || null, vorherDokumente: Array.isArray(vorherDokumente) ? vorherDokumente : [] });
    try { if (aiCreditsService && typeof aiCreditsService.logExtract === 'function') await aiCreditsService.logExtract(req.user.id, 'dokumente-auswerten'); } catch (e) { /* nicht kritisch */ }
    res.json(r);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/**
 * v1678: GET /api/v1/ai/dokument-arten — welche Arten kann der Import?
 * Damit das Frontend die Auswahlliste nicht doppelt führen muss.
 */
router.get('/dokument-arten', authenticate, (req, res) => {
  res.json({ arten: dokumentSchemas.typenListe() });
});

/**
 * v1677: POST /api/v1/ai/extract-rndg
 * Liest ein Restnutzungsdauergutachten (PDF-Text) und gibt Baujahr,
 * Gesamt- und Restnutzungsdauer, Modernisierungspunkte und das dort
 * gewählte Verfahren zurück.
 *
 * Das Extraktionsschema kommt aus dem Import-Modul v1.1.0. Die
 * RECHNUNG kommt weiter aus `rnd-calc.js` — das Gutachten liefert die
 * Eingaben, nicht das Ergebnis. Deshalb wird `rnd_jahre` zwar gelesen,
 * aber als Vergleichswert, nicht als Übernahme.
 *
 * Wie extract-expose: kein Credit-Verbrauch (Extraktion ≠ Analyse).
 */
router.post('/extract-rndg', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { text: _rohText, userApiKey: rawUserKey } = req.body || {};
    const text = schwaerzen.schwaerze(_rohText).text;   /* v2210: Personendaten vor dem Versand schwaerzen */
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    }
    if (!text || typeof text !== 'string' || text.length < 50) {
      return res.status(400).json({ error: 'Body muss "text" enthalten (mindestens 50 Zeichen).' });
    }

    const result = await openaiService.extractRndg(text, { userApiKey });
    try {
      if (aiCreditsService && typeof aiCreditsService.logExtract === 'function') {
        await aiCreditsService.logExtract(req.user.id, 'extract-rndg');
      }
    } catch (e) { /* nicht kritisch */ }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/**
 * V63.91: POST /api/v1/ai/extract-market-data
 * Extrahiert Marktwert/Verkehrswert + Lage-Scores aus einem PDF-Marktbericht
 * (PriceHubble, Sprengnetter, Maklergutachten). Wird im Tab Objekt durch einen
 * "Marktbericht-PDF importieren"-Button getriggert.
 *
 * Wie extract-expose: kein Credit-Verbrauch (Datenextraktion ≠ Analyse).
 */
router.post('/extract-market-data', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { text: _rohText, userApiKey: rawUserKey } = req.body || {};
    const text = schwaerzen.schwaerze(_rohText).text;   /* v2210: Personendaten vor dem Versand schwaerzen */
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    }
    if (!text || typeof text !== 'string' || text.length < 50) {
      return res.status(400).json({ error: 'Body muss "text" enthalten (mindestens 50 Zeichen).' });
    }

    const result = await openaiService.extractMarketData(text, { userApiKey });
    try {
      if (aiCreditsService && typeof aiCreditsService.logExtract === 'function') {
        await aiCreditsService.logExtract(req.user.id, 'extract-market-data');
      }
    } catch (e) { /* nicht kritisch */ }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/**
 * v503-voice: POST /api/v1/ai/extract-voice — Sprachaufzeichnung auswerten.
 * Body: { audio: base64 (ohne data:-Prefix), mime: 'audio/webm'|...,
 *         catalog: [{id, kind, label, hint?, options?:[{v,t}]}], userApiKey? }
 * Ablauf: Transkription (OpenAI Audio) -> Feld-Extraktion gegen den vom
 * Frontend mitgelieferten Laufzeit-Katalog (alle Tabs, Selects mit echten
 * Optionen -> KI brueckt freie Formulierungen auf Optionswerte).
 * Response: { transcript, fields: {feldId: wert}, unsicher: [feldId] }
 *
 * KEROSIN: 1 Liter pro Auswertung (Muster wie /analyze, v493-limits:
 * 1 Liter = 1 KI-Analyse). Pre-Check + consume nur bei Server-Key.
 * Zusaetzlich extractLimiter (30/h) + Groessenlimit (~10 min Audio).
 */
/* v536-transcribe-chunk: Live-Mitschrift aus MediaRecorder-Haeppchen (Web-Audio liefert
 * auf manchen Geraeten Stille -> Realtime-WS unbrauchbar). Nur Transkription, KEIN
 * Kerosin, KEINE Feld-Extraktion. Eigener grosszuegiger Limiter (4s-Takt). */
const liveTranscribeLimiter = rateLimit({ windowMs: 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false });
router.post('/transcribe-chunk', authenticate, liveTranscribeLimiter, async (req, res, next) => {
  try {
    const { audio, mime, userApiKey: rawUserKey } = req.body || {};
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;
    const apiKey = userApiKey || config.openai.apiKey;
    if (!apiKey) return res.status(503).json({ error: 'Kein OpenAI-API-Key verfuegbar.' });
    if (!audio || typeof audio !== 'string' || audio.length < 500) {
      return res.json({ text: '' });  /* zu kurz -> leer, kein Fehler */
    }
    if (audio.length > 8 * 1024 * 1024) {
      return res.status(413).json({ error: 'Live-Chunk zu gross.' });
    }
    let buf;
    try { buf = Buffer.from(audio, 'base64'); } catch (e) { return res.json({ text: '' }); }
    let text = '';
    try { text = await voiceExtractService.transcribe(buf, mime || 'audio/webm', apiKey); }
    catch (e) { return res.json({ text: '', warn: (e && e.message) || 'transcribe failed' }); }
    return res.json({ text: text || '' });
  } catch (err) { next(err); }
});

router.post('/extract-voice', authenticate, dialogLimiter, async (req, res, next) => {
  try {
    const { audio, mime, catalog, userApiKey: rawUserKey } = req.body || {};
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfuegbar.', needs_user_key: true });
    }
    if (!audio || typeof audio !== 'string' || audio.length < 2000) {
      return res.status(400).json({ error: 'Body muss "audio" (base64) enthalten.' });
    }
    if (audio.length > 26 * 1024 * 1024) {
      return res.status(413).json({ error: 'Aufnahme zu gross (max ca. 10 Minuten).' });
    }

    // Kerosin-Pre-Check (nur Server-Key) — Muster /analyze
    if (!userApiKey) {
      /* v1183: keine Kontingent-Sperre mehr — diese KI-Hilfe ist im Plan
         enthalten. Frueher stand hier ein 402 gegen den Litertank. */
    }

    /* v2956 · gesprochene Zeit aufs Co-Pilot-Tageslimit (s. _spracheRechnen) */
    let _sp = null;
    if (!userApiKey) {
      _sp = await _spracheRechnen(req.user.id, _spracheSekunden(req.body));
      if (!_sp.ok) {
        return res.status(429).json({ error: 'copilot_rate_limited',
          message: 'Co-Pilot-Tageslimit erreicht (' + _sp.limit + ' am Tag). Spracheingaben zählen mit – je angefangene 2 Minuten eine Frage. Morgen wieder verfügbar.' });
      }
    }

    const result = await voiceExtractService.extractFromAudio(audio, mime, catalog, {
      apiKey: config.openai.apiKey,
      userApiKey: userApiKey
    });
    if (_sp) await _spracheBuchen(_sp);

    /* v1259: Protokollieren, nicht abbuchen — diese KI-Hilfe ist im Plan
       enthalten (v1183). Der Aufruf stand hier ZWEIMAL hintereinander: einmal
       im if-Block, einmal ungeschuetzt danach. Jede Sprachauswertung hat also
       zwei Zeilen ins Protokoll geschrieben, und bei eigenem Nutzerschluessel
       sogar eine, obwohl wir gar nichts bezahlt haben. Auf einen Aufruf
       zusammengezogen, im if-Block, wo er hingehoert. */
    if (!userApiKey) {
      try {
        await aiCreditsService.logExtract(req.user.id, 'extract-voice');
      } catch (e) {
        console.warn('[ai/extract-voice] logExtract fehlgeschlagen:', e.message);
      }
    }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message });
    if (err.status) return res.status(err.status >= 500 ? 502 : err.status).json({ error: err.message });
    next(err);
  }
});

/* v1281-FRAGE · POST /api/v1/ai/copilot-frage
 *
 * Marcels Wunsch: „dann wäre es cool, wenn man ihm vielleicht auch einfach
 * Fragen stellen könnte … und dass er darauf dann antwortet zu dem Kontext,
 * den er bis dahin hat."
 *
 * Der Unterschied zu extract-text ist der Zweck: dort geht ein Wert INS
 * Formular, hier kommt eine Auskunft AN DEN MENSCHEN. Deshalb ein eigener
 * Endpunkt statt eines Schalters - zwei Zwecke in einer Route heisst, dass
 * ein Fehler im einen den anderen mitreisst.
 *
 * DREI REGELN stehen im Prompt, und jede hat einen Grund:
 *  1. Kurz. Zwei bis vier Saetze. Wer mitten in einer Aufnahme fragt, will
 *     weitermachen, nicht lesen.
 *  2. Keine Zahl erfinden. Was nicht im bekannten Stand steht, wird als
 *     unbekannt benannt - nicht geschaetzt. Das ist dieselbe Regel, nach
 *     der der Marktbericht ein Verfahren weglaesst, wenn eine Pflichtangabe
 *     fehlt.
 *  3. Keine Anlageberatung. Rechnen und einordnen ja, „kauf das" nein.
 */
router.post('/copilot-frage', authenticate, dialogLimiter, async (req, res, next) => {
  try {
    /* v1378 (C2): Der Begleitton kommt aus dem Frontend. Zwei Werte sind
       erlaubt, alles andere faellt auf "normal" zurueck - ein unbekannter
       Wert darf nie dazu fuehren, dass gar keine Tonregel im Prompt steht. */
    const { frage, kontext, modus } = req.body || {};
    const TON = (modus === 'lernen' || modus === 'profi') ? modus : 'normal';

    if (!config.openai.apiKey) return res.status(503).json({ error: 'Kein OpenAI-API-Key verfuegbar.' });
    if (!frage || typeof frage !== 'string' || frage.trim().length < 2) {
      return res.status(400).json({ error: 'Body muss "frage" enthalten.' });
    }
    const zeilen = [];
    if (kontext && typeof kontext === 'object') {
      /* v1288b: 80 statt 40 Zeilen und 200 statt 60 Zeichen je Wert.
         Der Sprechlauf schickt seit v1288b KLARTEXT-Bezeichnungen samt
         der abgeleiteten Groessen (Score, Cashflow, DSCR, Marktwert) —
         das sind mehr und laengere Zeilen als die 16 Feld-ids von v1280.
         Bei 40 waere ausgerechnet das Ende abgeschnitten worden, und dort
         stehen die Kennzahlen, nach denen gefragt wird. */
      Object.keys(kontext).slice(0, 80).forEach(function (k) {
        const v = kontext[k];
        if (v === '' || v === null || v === undefined) return;
        zeilen.push('  ' + k + ' = ' + String(v).slice(0, 200));
      });
    }
    const prompt = [
      'Du bist der Co-Pilot einer deutschen Immobilien-Investitionssoftware.',
      'Der Nutzer nimmt gerade ein Objekt auf und stellt zwischendurch eine Frage.',
      '',
      zeilen.length ? 'BEKANNTER STAND DIESES OBJEKTS (Bezeichnung = Wert):' : 'Zu diesem Objekt ist noch nichts bekannt.',
      zeilen.join('\n'),
      '',
      'REGELN:',
      /* ═══ v1378 (C2) · DER BEGLEITTON ═══════════════════════════════════
         Marcels Anforderung: zwei Modi, jederzeit umschaltbar - Lernmodus,
         der erklaert WOZU eine Angabe gebraucht wird, und Investor-Modus,
         der knapp bleibt.

         Hier stand nur die eine harte Regel "zwei bis vier Saetze". Sie ist
         ein guter Standard und bleibt es - aber sie war der Grund, warum
         das Frontend keinen Ton anfordern konnte: es gab keinen Parameter,
         nur einen festgeschriebenen Satz.

         Was sich NICHT aendert: alle anderen Regeln. Der Lernmodus darf
         mehr erklaeren, aber nichts erfinden; der Investor-Modus darf
         kuerzen, aber keine Quelle weglassen. Der Ton bestimmt die Laenge
         und die Tiefe der Erklaerung, nie den Inhalt. */
      TON === 'lernen'
        ? '1. Antworte auf DEUTSCH, im Du, in drei bis sechs Saetzen. LERNMODUS: ' +
          'erklaere zusaetzlich, WOZU die Groesse dient und wie sie sich auf die ' +
          'Rechnung auswirkt - eine Kennzahl ohne ihren Zweck ist eine Zahl zum ' +
          'Abschreiben. Ein Beispiel mit den bekannten Werten hilft mehr als eine ' +
          'Definition. Kein Markdown, keine Aufzaehlung, keine Ueberschrift.'
        : TON === 'profi'
        ? '1. Antworte auf DEUTSCH, im Du, in EINEM bis ZWEI Saetzen. ' +
          'INVESTOR-MODUS: der Nutzer kennt die Begriffe. Nenne die Zahl und die ' +
          'Folge, ohne den Begriff zu erklaeren. Keine Einleitung, kein ' +
          '"gute Frage", kein Markdown.'
        : '1. Antworte auf DEUTSCH, im Du, in zwei bis vier Saetzen. Kein Markdown, ' +
          'keine Aufzaehlung, keine Ueberschrift.',

      '2. Rechne gern mit den bekannten Werten und nenne dabei, WORAUS du',
      '   rechnest ("bei 200.000 Kaufpreis und 490 Miete sind das ...").',
      '3. Was nicht im bekannten Stand steht, ERFINDE NICHT. Sag stattdessen,',
      '   welche Angabe dir fehlt. Lieber eine Luecke benennen als eine Zahl,',
      '   die niemand belegen kann.',
      /* v1288b: Die Umkehrung derselben Regel. Gemessen am 10.09.2026:
         auf "Warum ist der Cashflow so negativ?" antwortete das Modell
         "fuer eine saubere Erklaerung fehlt mir noch der Zinssatz, die
         Tilgung" — beide standen im Kontext, damals aber als `d1z` und
         `d1t`. Der Kontext traegt jetzt Klartext; damit ist eine gemeldete
         Luecke, die keine ist, kein Verstaendnisproblem mehr, sondern ein
         Fehler. */
      '3b. UMGEKEHRT GILT DASSELBE: was oben steht, IST bekannt. Behaupte',
      '   nie, dir fehle eine Angabe, die in der Liste steht — lies sie',
      '   dort nach und rechne damit. Der Stand enthaelt neben den',
      '   Eingaben auch bereits berechnete Kennzahlen (Cashflow, DSCR,',
      '   LTV, Renditen, Deal Score); nutze sie, statt sie neu zu schaetzen.',
      '4. Keine Anlageberatung und keine Kaufempfehlung. Einordnen ja,',
      '   entscheiden nein - das bleibt beim Nutzer.',
      '5. Fragt der Nutzer nach einem Fachbegriff (DSCR, IRR, AfA, Sonder-AfA,',
      '   Liegenschaftszins), erklaere ihn in einem Satz und rechne ihn, wenn',
      '   die noetigen Werte bekannt sind.',
      /* v1288b: Die Score-Stufen sind in der Haupt-App eine feste Kette
         (CLAUDE.md, js/dashboard.js:390). Ein Modell, das denselben Score
         mit einem anderen Wort belegt, erzeugt genau den Widerspruch, der
         in v1203 im Marktbericht aufgefallen ist. */
      '6. Score-Stufen, falls du einen Score einordnest: ab 85 Sehr gut, ab 70',
      '   Gut, ab 50 Solide, ab 35 Schwach, darunter Kritisch. Benutze',
      '   genau diese Woerter.',
      /* v1288b: Steht bei einem Wert eine Quelle, gehoert sie zur Auskunft.
         Ein amtlicher Bodenrichtwert und eine Schaetzung sind nicht
         dasselbe, und der Unterschied ist im Zweifel die ganze Antwort. */
      '7. Steht hinter einem Wert "[Quelle: ...]", stammt er nicht vom',
      '   Nutzer, sondern aus einem Abruf oder seinen Einstellungen. Sag',
      '   das dazu, wenn du dich auf so einen Wert stuetzt.',
      /* ═══ v1319 · Allgemeinwissen ist keine erfundene Zahl ═══════════════
         Marcels Wunsch: „Ich würde gerne dem Co-Piloten einfach im Chat auch
         Fragen stellen. Zum Beispiel: Wie ist denn die Postleitzahl von
         Herford? Und dann schaltet er einmal um, sucht die Postleitzahl von
         Herford … und würde danach aber in seinem normalen Jargon
         weitermachen."

         WARUM DAS BISHER NICHT GING: Regel 3 verbietet alles, was nicht im
         bekannten Stand steht. Diese Regel ist richtig und bleibt — sie
         verhindert, dass das Modell eine Wohnflaeche schaetzt oder einen
         Kaufpreis erfindet. Nur trifft sie auch „Wie ist die Postleitzahl
         von Herford?", und darauf ist „das steht nicht im Stand" keine
         Antwort, sondern eine Ausrede.

         DIE GRENZE, die den Unterschied macht: es geht darum, ob eine
         Angabe zu DIESEM Objekt gehoert oder allgemein nachschlagbar ist.
         Die Wohnflaeche dieser Wohnung kennt nur der Nutzer. Die
         Postleitzahl von Herford kennt jeder — sie ist keine Schaetzung,
         sie ist ein Fakt. */
      '8. ALLGEMEINE SACHFRAGEN BEANTWORTEST DU AUS DEINEM WISSEN. Postleitzahl,',
      '   Vorwahl, Einwohnerzahl, Bundesland, Grunderwerbsteuersatz eines Landes,',
      '   was ein Erbbaurecht ist, wie ein Liegenschaftszins wirkt - das sind',
      '   Fakten, keine Schaetzungen. Antworte darauf normal und sag, wenn du',
      '   dir bei einem Detail unsicher bist. Gibt es mehrere richtige Antworten',
      '   (Herford hat mehrere Postleitzahlen), nenne sie.',
      '   DIE GRENZE ZU REGEL 3: dort geht es um Angaben zu DIESEM Objekt -',
      '   Wohnflaeche, Kaufpreis, Miete, Baujahr. Die kennt nur der Nutzer, die',
      '   erfindest du nie. Was jeder nachschlagen kann, darfst du sagen.',
      '9. Nach einer solchen Auskunft machst du im normalen Ton weiter - kein',
      '   Themenwechsel, keine Entschuldigung, kein "zurueck zum Thema". Die',
      '   offene Frage blendet die Oberflaeche selbst wieder ein.',
      '',
      'FRAGE DES NUTZERS:',
      '"""',
      String(frage).slice(0, 800),
      '"""'
    ].join('\n');

    const modell = process.env.OPENAI_COPILOT_MODEL || process.env.OPENAI_VOICE_EXTRACT_MODEL || 'gpt-5.4-mini';
    /* v6220 · eigener Schluessel des Kunden zuerst (services/kiSchluessel.js), kein Rueckfall auf unseren */
    const _ks = await require('../services/kiSchluessel').aufloesen({ userId: req.user && req.user.id });
    await kiVerbrauch.vorAufruf({ eigenerSchluessel: _ks.eigener });   /* v3318 · meist schon von _kiPruefung erledigt (je Vorgang einmal) */
    const r = await fetch(require('../services/kiSchluessel').openaiUrl('/responses', _ks.eigener), {   /* v7110 */
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + _ks.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ store: false, model: modell, input: [{ role: 'user', content: prompt }], max_output_tokens: 700 })
    });
    const data = await r.json().catch(() => null);
    kiVerbrauch.erfassen({ funktion: 'copilot-frage', modell: modell, data: data, eigenerSchluessel: _ks.eigener });   /* v3318 (vorAufruf: _kiPruefung) */
    if (!r.ok) {
      const _kf = require('../services/kiSchluessel').fehlerNachAntwort(_ks, r.status, JSON.stringify(data || {}));
      if (_kf) return res.status(424).json({ error: _kf.message, code: _kf.code });
      const msg = (data && data.error && data.error.message) || ('Fehler ' + r.status);
      return res.status(502).json({ error: msg });
    }
    let text = '';
    try {
      if (typeof data.output_text === 'string') text = data.output_text;
      else if (Array.isArray(data.output)) {
        data.output.forEach(function (o) {
          (o.content || []).forEach(function (c) { if (c.type === 'output_text' && c.text) text += c.text; });
        });
      }
    } catch (e) {}
    text = String(text || '').trim();
    if (!text) return res.status(502).json({ error: 'Keine Antwort erhalten.' });
    res.json({ antwort: text });
  } catch (err) {
    if (err.status) return res.status(err.status >= 500 ? 502 : err.status).json({ error: err.message });
    next(err);
  }
});

/* v1273-RUECKFRAGE · POST /api/v1/ai/extract-text
 * Kurzantwort auf eine gezielte Rueckfrage: Text + Mini-Katalog rein,
 * Werte raus. Kein Audio, also keine Transkription - der teuerste Posten
 * faellt weg. Derselbe Limiter wie extract-voice; der Katalog ist hier
 * absichtlich klein (die zwei, drei gefragten Felder), was den Aufruf
 * zusaetzlich billig macht.
 */
router.post('/extract-text', authenticate, dialogLimiter, async (req, res, next) => {
  try {
    const { text, catalog, userApiKey: rawUserKey } = req.body || {};
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfuegbar.', needs_user_key: true });
    }
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Body muss "text" enthalten.' });
    }
    /* v1278: Inseratstexte sind laenger als Kurzantworten - ein aus dem
       Browser kopiertes IS24-Expose hat gemessen ueber 6.000 Zeichen. */
    var _modus = (req.body && req.body.modus === "inserat") ? "inserat" : "antwort";
    if (text.length > (_modus === "inserat" ? 40000 : 4000)) {
      return res.status(413).json({ error: "Text zu lang." });
    }

    const result = await voiceExtractService.extractFromText(text, catalog, {
      apiKey: config.openai.apiKey,
      userApiKey: userApiKey,
      modus: _modus,
      kontext: (req.body && req.body.kontext) || null   /* v1280 */
    });

    /* Protokollieren, nicht abbuchen - wie bei extract-voice (v1183). */
    if (!userApiKey) {
      try {
        await aiCreditsService.logExtract(req.user.id, 'extract-text');
      } catch (e) {
        console.warn('[ai/extract-text] logExtract fehlgeschlagen:', e.message);
      }
    }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message });
    if (err.status) return res.status(err.status >= 500 ? 502 : err.status).json({ error: err.message });
    next(err);
  }
});

/**
 * V39: POST /api/v1/ai/qc-suggest — KI-Vorschläge für Quick Check Felder.
 *
 * Body:
 *   group: 'rent' | 'mgmt' | 'finance'
 *   context: { adresse, ort, kaufpreis, wohnflaeche, baujahr }
 *
 * Response: { suggestions: { fieldName: { value, source, reasoning } } }
 */
/* v513-voice: Live-Zwischenauswertung waehrend des Sprechens.
 * Transkript-Text rein -> Array erkannter Feld-ids raus (keine Werte).
 * KEIN Kerosin-Consume (Eigenkosten), nur Server-Key, eigener Limiter,
 * fail-soft: liefert im Zweifel { ids: [] } statt zu fehlern. */
const quickMatchLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 240, standardHeaders: true, legacyHeaders: false });
router.post('/voice-quickmatch', authenticate, quickMatchLimiter, async (req, res) => {
  try {
    const { transcript, catalog } = req.body || {};
    if (!config.openai.apiKey) return res.json({ ids: [] });  // nur Server-Key
    if (!transcript || typeof transcript !== 'string' || transcript.length < 3) return res.json({ ids: [] });
    const out = await voiceExtractService.quickMatch(transcript.slice(0, 8000), catalog, config.openai.apiKey);
    res.json({ ids: (out && out.ids) || [], kosten: (out && out.kosten) || null });  /* v1259 */
  } catch (err) {
    res.json({ ids: [] });  // Live-Hilfe darf nie hart fehlschlagen
  }
});

router.post('/qc-suggest', authenticate, plzValidator.middleware, /* V229: PLZ-Halluzinationsschutz */ /* V186: kein requireUnderLimit, AI-Credits ist Wahrheit */ async (req, res, next) => {
  try {
    const { group, context, userApiKey: rawUserKey } = req.body || {};
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfügbar.', needs_user_key: true });
    }
    if (!group || !['rent', 'mgmt', 'finance'].includes(group)) {
      return res.status(400).json({ error: 'group muss "rent", "mgmt" oder "finance" sein.' });
    }
    if (!context || (!context.ort && !context.adresse)) {
      return res.status(400).json({ error: 'context.ort oder context.adresse erforderlich.' });
    }

    const result = await openaiService.suggestQcFields(group, context, { userApiKey });
    try { await usageService.incrementUsage(req.user.id, 'ai_analysis'); } catch (e) {}
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});





/**
 * V187 Hotfix: POST /ai/bodenrichtwert
 * Schätzt den Bodenrichtwert anhand der Adresse via OpenAI.
 * Body: { str?, plz, ort, userApiKey? }
 * Returns: { value: number, confidence: 'niedrig'|'mittel'|'hoch', reasoning: string }
 *
 * Implementiert wie /lage: nutzt openaiService.callOpenAI() als rohen Call
 * mit eigenem Prompt + JSON-Response-Parsing.
 */
router.post('/bodenrichtwert', authenticate, plzValidator.middleware, /* V229: PLZ-Halluzinationsschutz */ async (req, res, next) => {
  try {
    const payload = req.body || {};
    const userApiKey = typeof payload.userApiKey === 'string' && payload.userApiKey.startsWith('sk-')
      ? payload.userApiKey
      : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({
        error: 'Kein OpenAI-API-Key verfügbar.',
        needs_user_key: true
      });
    }
    if (!payload.plz || !payload.ort) {
      return res.status(400).json({ error: 'plz und ort sind erforderlich' });
    }

    // Credit-Pre-Check (nur wenn Server-Key)
    if (!userApiKey) {
      /* v1183: keine Kontingent-Sperre mehr — diese KI-Hilfe ist im Plan
         enthalten. Frueher stand hier ein 402 gegen den Litertank. */
    }

    // Adresse zusammenbauen
    const address = [payload.str, payload.plz, payload.ort].filter(Boolean).join(', ');

    // V187-h3: Prompt OHNE konkretes Zahlen-Beispiel (vermeidet Few-Shot-Bias auf 250)
    // Web-Search ist ueber callOpenAI/Responses-API standardmaessig aktiv (web_search_preview tool)
    const hasStreet = !!(payload.str && String(payload.str).trim());
    const addressInfo = hasStreet 
      ? 'Strasse + PLZ + Ort vorhanden'
      : 'NUR PLZ + Ort (keine Strasse) - schaetze den durchschnittlichen Bodenrichtwert fuer das PLZ-Gebiet';

    const prompt = [
      'Du bist Sachverstaendiger fuer Immobilienbewertung in Deutschland und kennst die BORIS-Portale aller Bundeslaender.',
      '',
      'AUFGABE: Recherchiere mit der Web-Suche den AKTUELLEN Bodenrichtwert fuer:',
      '  Adresse: ' + address,
      '  Datenlage: ' + addressInfo,
      '',
      'VORGEHEN:',
      '1. Suche im Web nach dem zustaendigen BORIS-Portal des Bundeslandes / der Stadt.',
      '2. Suche nach typischen Bodenrichtwerten fuer diese PLZ / diesen Stadtteil.',
      '3. Beruecksichtige Wohnbauflaeche (W) vs Mischgebiet (M) - wir bewerten Wohnen.',
      '4. Nimm wenn moeglich das aktuelle BORIS-Datum.',
      '',
      'WICHTIGE REGELN:',
      '- Erfinde KEINE Werte. Wenn die Recherche keine belastbare Quelle ergibt: confidence = niedrig und value = best-guess basierend auf Region.',
      '- Realistische Bandbreiten Deutschland (Wohnen):',
      '    laendlich        20 - 80 EUR/m^2',
      '    Kleinstadt       80 - 250 EUR/m^2',
      '    Mittelstadt     200 - 600 EUR/m^2',
      '    Grossstadt      400 - 2000 EUR/m^2',
      '    Top-Lagen (Muenchen / Frankfurt / Hamburg / Berlin Mitte) 2000 - 10000+ EUR/m^2',
      '- Die Zahl im value-Feld MUSS zur konkreten Region passen. Beispiel: 250 EUR/m^2 sind FALSCH fuer Muenchen-Innenstadt und FALSCH fuer ein Dorf in Mecklenburg.',
      '- confidence hoch = echte BORIS-Quelle gefunden.',
      '- confidence mittel = Vergleichswerte fuer das Gebiet, aber keine exakte BORIS-Karte.',
      '- confidence niedrig = nur Schaetzung aus Bundesland-Durchschnitt.',
      '',
      'OUTPUT-FORMAT (NUR dieses JSON, keine Markdown-Backticks, kein Drumherum):',
      '{',
      '  "value": <Zahl_EUR_pro_m2>,',
      '  "confidence": "niedrig" | "mittel" | "hoch",',
      '  "reasoning": "<konkrete_Begruendung_mit_Quelle_und_Region_max_150_Zeichen>",',
      '  "source_url": "<BORIS_URL_falls_gefunden_sonst_leer>"',
      '}',
      '',
      'KRITISCH: Die Zahl im value-Feld MUSS aus deiner Web-Recherche stammen und regional plausibel sein. NICHT die Platzhalter-Schreibweise wiederholen.'
    ].join('\n');

    // OpenAI-Call mit Web-Search (callOpenAI nutzt Responses-API mit web_search_preview standardmaessig)
    const raw = await openaiService.callOpenAI(prompt, {
      userApiKey: userApiKey,
      aiOptions: { temperature: 0.3 }
    });

    // Response parsen (kann String mit Markdown sein)
    let parsed = null;
    let rawText = '';
    try {
      // callOpenAI kann String oder Object zurückgeben — robust extrahieren
      if (typeof raw === 'string') {
        rawText = raw;
      } else if (raw && typeof raw.text === 'string') {
        rawText = raw.text;
      } else if (raw && typeof raw.output_text === 'string') {
        rawText = raw.output_text;
      } else if (raw && typeof raw.content === 'string') {
        rawText = raw.content;
      } else if (raw && raw.choices && raw.choices[0] && raw.choices[0].message) {
        rawText = raw.choices[0].message.content || '';
      } else if (raw && Array.isArray(raw.output)) {
        try {
          for (const blk of raw.output) {
            if (blk.content && Array.isArray(blk.content)) {
              for (const it of blk.content) {
                if (typeof it.text === 'string') { rawText += it.text; }
              }
            }
          }
        } catch (e) { rawText = JSON.stringify(raw); }
      } else {
        rawText = JSON.stringify(raw);
      }
      console.log('[ai/bodenrichtwert] Raw-Text length:', rawText.length, 'preview:', rawText.substring(0, 300));
      if (rawText) {
        parsed = openaiService.extractJson(rawText);
      }
    } catch (e) {
      console.warn('[ai/bodenrichtwert] JSON-Parse failed:', e.message, '— rawText len:', rawText.length);
    }

    /* ═══ v1264 · Wenn die KI erzählt statt JSON zu liefern ═══════════════
       Gemessen am 08.09.2026 mit „Sachsenstraße, 32052 Herford": HTTP 502,
       „KI-Antwort konnte nicht als JSON gelesen werden." Im verworfenen Text
       stand: „Für Herford, eine Mittelstadt, ist ein Wert von etwa 200 EUR/m²
       realistisch. Da keine genauen Daten vorliegen, ist die Zuverlässigkeit
       dieser Schätzung jedoch gering."

       Also: die Antwort war brauchbar, nur nicht im geforderten Format. Das
       Modell recherchiert im Web und neigt dann zum Erzählen — die
       JSON-Anweisung steht mitten in einem langen Prompt und geht unter.

       Statt den Fund wegzuwerfen, lassen wir ein kleines Modell den Text in
       JSON überführen. Das ist zuverlässiger als eine Regex: „zwischen 20
       und 600 EUR/m², für Herford etwa 200" enthält drei Zahlen, und ein
       Mustertreffer erwischt leicht die falsche. Eine falsche
       Bodenrichtwert-Zahl wandert in Sachwert und Bewertung — da ist ein
       zweiter Aufruf für 0,004 Cent die günstigere Lösung.

       Die Konfidenz wird dabei auf „niedrig" gedeckelt: Wer das Format nicht
       einhält, hat meist auch keine belastbare Quelle gefunden. */
    if (!parsed || typeof parsed !== 'object') {
      if (rawText && rawText.length > 20) {
        try {
          const nachlese = await openaiService.callOpenAI(
            'Aus dem folgenden deutschen Text soll EIN Bodenrichtwert in EUR pro Quadratmeter ' +
            'herausgelesen werden. Nenne die Zahl, die der Text als Schaetzung FUER DIESEN ORT ' +
            'angibt — NICHT die Raender einer allgemeinen Bandbreite.\n' +
            'Antworte ausschliesslich mit JSON: {"value": <Zahl oder 0>, "reasoning": "<max 150 Zeichen>"}\n' +
            'Findet sich keine ortsbezogene Zahl: value = 0.\n\nTEXT:\n"""\n' +
            rawText.substring(0, 3000) + '\n"""',
            { userApiKey: userApiKey, aiOptions: { temperature: 0 }, model: 'gpt-4o-mini', noWebSearch: true }
          );
          const nachText = (typeof nachlese === 'string') ? nachlese
            : (nachlese && (nachlese.text || nachlese.output_text || nachlese.content)) || '';
          const nachJson = nachText ? openaiService.extractJson(nachText) : null;
          if (nachJson && typeof nachJson === 'object') {
            parsed = {
              value: nachJson.value,
              confidence: 'niedrig',
              reasoning: String(nachJson.reasoning || '').substring(0, 200),
              source_url: ''
            };
            console.log('[ai/bodenrichtwert] v1264 Nachlese griff:', parsed.value);
          }
        } catch (e) {
          console.warn('[ai/bodenrichtwert] v1264 Nachlese fehlgeschlagen:', e.message);
        }
      }
    }

    /* Auch die Nachlese kann scheitern. Dann KEIN 502 mehr: der Text der KI
       ist für den Nutzer immer noch die bessere Auskunft als eine
       Fehlermeldung. value = 0 heisst „nichts übernommen", das Feld bleibt
       leer, und die Begründung sagt, was die Recherche ergeben hat. */
    if (!parsed || typeof parsed !== 'object') {
      return res.json({
        value: 0,
        confidence: 'niedrig',
        reasoning: rawText
          ? ('Keine verwertbare Zahl gefunden. Die Recherche ergab: ' + rawText.substring(0, 300))
          : 'Die Recherche lieferte keine Antwort.',
        source: 'openai'
      });
    }

    const value = parseFloat(parsed.value);
    const confidence = ['niedrig', 'mittel', 'hoch'].includes(parsed.confidence)
      ? parsed.confidence
      : 'niedrig';
    const reasoning = String(parsed.reasoning || '').substring(0, 200);

    if (isNaN(value) || value <= 0) {
      return res.json({
        value: 0,
        confidence: 'niedrig',
        reasoning: reasoning || 'Keine sinnvolle Schaetzung moeglich.',
        source: 'openai'
      });
    }

    // Credits verbrauchen (nur wenn Server-Key)
    if (!userApiKey) {
      try {
        await aiCreditsService.logExtract(req.user.id, 'bodenrichtwert'); /* v1183: im Plan enthalten */
      } catch (e) {
        console.warn('[ai/bodenrichtwert] Credits consume failed:', e.message);
      }
    }

    try { await usageService.incrementUsage(req.user.id, 'ai_analysis'); } catch (e) {}

    res.json({
      value: Math.round(value),
      confidence: confidence,
      reasoning: reasoning,
      source: 'openai-' + (config.openai.defaultModel || 'gpt-4o-mini')
    });
  } catch (err) {
    if (err.code === 'NO_API_KEY') {
      return res.status(503).json({ error: 'OpenAI-API-Key nicht konfiguriert.' });
    }
    if (err.status === 401) {
      return res.status(401).json({
        error: err.message || 'OpenAI-Authentifizierung fehlgeschlagen.',
        keySource: err.keySource || 'server'
      });
    }
    next(err);
  }
});

/* V288-bmf-gaa-applied */
/**
 * V288: POST /ai/bmf-gaa
 * Schätzt 4 GAA-Werte (Gutachterausschuss-Werte) für BMF-Kaufpreisaufteilung
 * via OpenAI in EINEM Call:
 *   - brw                  (Bodenrichtwert in €/m²)
 *   - vergleichsmiete_range (Vergleichsmiete in €/m²/Monat, Range low/high)
 *   - liegenschaftszins    (in %)
 *   - sachwertfaktor       (Faktor, einheitslos)
 *   - vergleichsfaktor?    (optional, einheitslos)
 *
 * Body: { str?, plz, ort, baujahr, grundstuecksart?, wohnflaeche?, userApiKey? }
 * Auth: Bearer JWT
 * Credits: 1 (analog /bodenrichtwert)
 */
router.post('/bmf-gaa', authenticate, plzValidator.middleware, async (req, res, next) => {
  try {
    const payload = req.body || {};
    const userApiKey = typeof payload.userApiKey === 'string' && payload.userApiKey.startsWith('sk-')
      ? payload.userApiKey
      : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({
        error: 'Kein OpenAI-API-Key verfügbar.',
        needs_user_key: true
      });
    }
    if (!payload.plz || !payload.ort) {
      return res.status(400).json({ error: 'plz und ort sind erforderlich' });
    }

    // Credit-Pre-Check (nur wenn Server-Key)
    if (!userApiKey) {
      /* v1183: keine Kontingent-Sperre mehr — diese KI-Hilfe ist im Plan
         enthalten. Frueher stand hier ein 402 gegen den Litertank. */
    }

    // Adresse + Kontext zusammenbauen
    const address = [payload.str, payload.plz, payload.ort].filter(Boolean).join(', ');
    const baujahr = parseInt(payload.baujahr) || null;
    const grundstuecksart = payload.grundstuecksart || 'Wohnimmobilie';
    const wfl = parseFloat(payload.wohnflaeche) || null;

    const prompt = [
      'Du bist Gutachter-Experte für deutsche Immobilien-Bewertung nach BMF-Arbeitshilfe (Stand März 2026).',
      'Schätze für diese Immobilie die 4 wichtigsten GAA-Werte (Gutachterausschuss-Werte):',
      '',
      'Adresse: ' + address,
      'Baujahr: ' + (baujahr || '(unbekannt)'),
      'Grundstücksart: ' + grundstuecksart,
      'Wohnfläche: ' + (wfl ? wfl + ' m²' : '(unbekannt)'),
      '',
      'GESUCHTE WERTE:',
      '1) brw — Bodenrichtwert in €/m² Grundstücksfläche (von BORIS-D/Gutachterausschuss)',
      '2) vergleichsmiete_range — Vergleichsmiete (ortsüblich, kalt) in €/m²/Monat',
      '     · low: niedriges Quartil',
      '     · high: hohes Quartil',
      '3) liegenschaftszins — Liegenschaftszinssatz in % (typisch 3-7% für Wohnimmobilien)',
      '4) sachwertfaktor — Sachwertfaktor (typisch 0.6-1.4, abhängig vom Markt)',
      '',
      'OPTIONAL: vergleichsfaktor (Vergleichswert-Marktanpassungsfaktor, falls Daten existieren)',
      '',
      'Antworte AUSSCHLIESSLICH als JSON mit dieser Struktur:',
      '{',
      '  "brw": <number>,',
      '  "vergleichsmiete_range": { "low": <number>, "high": <number> },',
      '  "liegenschaftszins": <number>,',
      '  "sachwertfaktor": <number>,',
      '  "vergleichsfaktor": <number|null>,',
      '  "confidence": "niedrig"|"mittel"|"hoch",',
      '  "reasoning": "<kurze Begründung, max 300 Zeichen, welche Quellen/Vergleiche>"',
      '}',
      '',
      'Wichtig: Wenn keine belastbaren Daten vorliegen, gib confidence="niedrig" zurück.',
      'Niemals raten oder halluzinieren — bei Unsicherheit konservative Werte.'
    ].join('\n');

    let raw;
    try {
      raw = await openaiService.callOpenAI(prompt, {
        userApiKey,
        temperature: 0.1,
        maxTokens: 600,
        responseFormat: { type: 'json_object' }
      });
    } catch (oaErr) {
      console.warn('[ai/bmf-gaa] OpenAI call failed:', oaErr.message);
      return res.status(502).json({
        error: 'OpenAI-Aufruf fehlgeschlagen',
        detail: oaErr.message
      });
    }

    let rawText = '';
    let parsed = null;
    try {
      if (raw && typeof raw === 'object' && typeof raw.content === 'string') {
        rawText = raw.content;
      } else if (typeof raw === 'string') {
        rawText = raw;
      } else {
        rawText = JSON.stringify(raw);
      }
      console.log('[ai/bmf-gaa] Raw-Text length:', rawText.length, 'preview:', rawText.substring(0, 300));
      if (rawText) {
        parsed = openaiService.extractJson(rawText);
      }
    } catch (e) {
      console.warn('[ai/bmf-gaa] JSON-Parse failed:', e.message);
    }

    if (!parsed || typeof parsed !== 'object') {
      return res.status(502).json({
        error: 'KI-Antwort konnte nicht als JSON gelesen werden.',
        raw: rawText ? rawText.substring(0, 500) : 'leer'
      });
    }

    // Validierung der Werte
    const brw = parseFloat(parsed.brw);
    const liegZ = parseFloat(parsed.liegenschaftszins);
    const sachF = parseFloat(parsed.sachwertfaktor);
    const vergF = parsed.vergleichsfaktor != null ? parseFloat(parsed.vergleichsfaktor) : null;

    let vmRange = null;
    if (parsed.vergleichsmiete_range && typeof parsed.vergleichsmiete_range === 'object') {
      const lo = parseFloat(parsed.vergleichsmiete_range.low);
      const hi = parseFloat(parsed.vergleichsmiete_range.high);
      if (!isNaN(lo) && !isNaN(hi) && lo > 0 && hi >= lo) {
        vmRange = { low: lo, high: hi };
      }
    }

    const confidence = ['niedrig', 'mittel', 'hoch'].includes(parsed.confidence)
      ? parsed.confidence
      : 'niedrig';
    const reasoning = String(parsed.reasoning || '').substring(0, 300);

    // Sanity-Checks auf realistische Bereiche
    const warnings = [];
    if (isNaN(brw) || brw <= 0 || brw > 50000) warnings.push('brw außerhalb plausibler Bereich');
    if (isNaN(liegZ) || liegZ < 0.5 || liegZ > 15) warnings.push('liegenschaftszins außerhalb plausibler Bereich');
    if (isNaN(sachF) || sachF < 0.2 || sachF > 3.0) warnings.push('sachwertfaktor außerhalb plausibler Bereich');

    // Credits verbrauchen (nur wenn Server-Key + erfolgreich)
    if (!userApiKey) {
      try {
        await aiCreditsService.logExtract(req.user.id, 'bmf-gaa'); /* v1183: im Plan enthalten */
      } catch (e) {
        console.warn('[ai/bmf-gaa] credit-deduct failed:', e.message);
      }
    }

    res.json({
      brw: isNaN(brw) ? null : brw,
      vergleichsmiete_range: vmRange,
      liegenschaftszins: isNaN(liegZ) ? null : liegZ,
      sachwertfaktor: isNaN(sachF) ? null : sachF,
      vergleichsfaktor: vergF != null && !isNaN(vergF) ? vergF : null,
      confidence,
      reasoning: reasoning || 'Keine ausreichenden Daten für belastbare Schätzung.',
      warnings,
      source: 'openai',
      address
    });
  } catch (err) {
    next(err);
  }
});

/**
 * v361-enrich-market-fields: POST /api/v1/ai/enrich-market-fields
 * Ermittelt fehlende Lage-Felder nach Marktbericht-Import. Bekommt den PDF-Text +
 * Liste fehlender Felder. Leitet zuerst aus dem Bericht ab, sonst web_search.
 * Pro Feld: { value, herkunft: 'kontext'|'kontext+ki', text }.
 * Kostet 1 Credit pro Aufruf (egal wie viele Felder).
 */
router.post('/enrich-market-fields', authenticate, extractLimiter, async (req, res, next) => {
  try {
    const { text, fields, context, userApiKey: rawUserKey } = req.body || {};
    const userApiKey = typeof rawUserKey === 'string' && rawUserKey.startsWith('sk-') ? rawUserKey : null;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfuegbar.', needs_user_key: true });
    }
    if (!text || typeof text !== 'string' || text.length < 50) {
      return res.status(400).json({ error: 'Body muss "text" enthalten (mindestens 50 Zeichen).' });
    }
    if (!Array.isArray(fields) || fields.length === 0) {
      return res.status(400).json({ error: 'Body muss "fields" als nicht-leeres Array enthalten.' });
    }

    // Credit-Check (1 Credit pro Aufruf) — nur bei Server-Key
    if (!userApiKey) {
      /* v1183: keine Kontingent-Sperre mehr — diese KI-Hilfe ist im Plan
         enthalten. Frueher stand hier ein 402 gegen den Litertank. */
    }

    const result = await openaiService.enrichMarketFields(text, fields, context || {}, { userApiKey });

    if (!userApiKey) {
      try { await aiCreditsService.logExtract(req.user.id, 'enrich-market-fields'); } catch (e) {} /* v1183: im Plan enthalten */
    }
    try { await usageService.incrementUsage(req.user.id, 'ai_analysis'); } catch (e) {}
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message, needs_user_key: err.keySource === 'user' });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});

/* v585-copilot-route BEGIN */
/* v588-copilot-tiering */
/**
 * POST /api/v1/ai/copilot — Co-Pilot Chat. KEIN Kerosin, plan-basiertes Tageslimit.
 * Tier aus dem bekannten Monatslimit abgeleitet (aiCreditsService.getStatus ist Wahrheit):
 *   monthly_limit 2->free(10) 10->starter(50) 40->investor(150) 100->pro(300)
 * Body: { message, history:[{role,content}], context:{...}, allowWeb:bool, userApiKey? }
 */
/* v2955 · Marcel 25.10.2026: Starter 20, Investor 50, Pro 100 (vorher 50/150/300). Spiegel: config.js limits.copilot_tag */
const COPILOT_PLAN_LIMITS = { free: 10, starter: 20, investor: 50, pro: 100, partner: 100 };
/* STILLGELEGT v1183 — die Ableitung ueber das Monatslimit in Litern. */
const _COPILOT_BY_MONTHLY = { 2: 10, 10: 50, 40: 150, 100: 300 };
/* v3318 · DER TAGESZAEHLER STEHT IN DER DATENBANK (ki_tageszaehler, Migration 103).
   Hier stand eine Map im Arbeitsspeicher (_cpDaily) - jeder Deploy und jeder Neustart setzte
   das Limit auf 0 zurueck. Zaehler je Berliner Kalendertag: kiVerbrauch.tagStand/tagErhoehen. */
/* v1183: das Tageslimit haengt jetzt direkt am PLAN. Vorher wurde es aus
   `monthly_limit` (Liter) zurueckgerechnet — ein Umweg, der mit dem Tank
   gestorben ist und stillschweigend jeden auf `free` gesetzt haette.
   `partner` ist ein erweiterter Pro und stand in der alten Tabelle gar
   nicht drin; er faellt hier nicht mehr durch. */
async function _copilotLimit(uid) {
  try {
    const st = await aiCreditsService.getStatus(uid);
    return COPILOT_PLAN_LIMITS[st && st.plan] || COPILOT_PLAN_LIMITS.free;
  } catch (e) { return COPILOT_PLAN_LIMITS.free; }
}
/* v2956 · SPRACHEINGABE ZAEHLT AUFS CO-PILOT-TAGESLIMIT (Marcel 25.10.2026:
   „ja so umsetzen"). Umwandlung in Text plus Auslesen kostet je Aufnahme etwa
   so viel wie eine bis zwei Co-Pilot-Antworten. Gezaehlt wird die GESPROCHENE
   Zeit: je angefangene 2 Minuten am Tag eine Frage. Eine Aufnahme bis 2 Minuten
   kostet also 1; die vielen kurzen Antworten eines Sprechlaufs (je 3-10 s)
   kosten zusammen, nicht jede einzeln - sonst waere ein einziger Sprechlauf
   (30-40 Antworten) mehr als das ganze Starter-Limit.
   Derselbe Zaehler wie der Co-Pilot (_cpDaily), kein zweiter. Eigener Schluessel = frei. */
const SPRACHE_BLOCK_S = 120;
function _spracheSekunden(body) {
  const b64 = String((body && body.audio) || '');
  const bytes = b64.length * 0.75;
  /* Untergrenze aus der Dateigroesse (hoechstens 256 kbit/s), damit 0 Sekunden nicht durchgeht;
     ohne Angabe vom Browser: 32 kbit/s angenommen */
  const min = Math.max(1, Math.round(bytes / 32000));
  const d = Number(body && body.dauer_s);
  if (Number.isFinite(d) && d > 0) return Math.min(600, Math.max(min, Math.round(d)));
  return Math.min(600, Math.max(min, Math.round(bytes / 4000)));
}
async function _spracheRechnen(uid, sek) {
  const limit = await _copilotLimit(uid);
  const st = await kiVerbrauch.tagStand(uid);
  const vor = st.sprache_s, nach = vor + sek;
  const neu = Math.ceil(nach / SPRACHE_BLOCK_S) - Math.ceil(vor / SPRACHE_BLOCK_S);
  const used = st.copilot;
  return { ok: !(neu > 0 && used + neu > limit), limit: limit, uid: uid, sek: sek, neu: neu, used: used };
}
async function _spracheBuchen(r) {
  try { await kiVerbrauch.tagErhoehen(r.uid, Math.max(0, r.neu), r.sek); } catch (e) { console.warn('[ai] Tageszaehler Sprache:', e.message); }
}
/* ══ v3025 · DAS OBJEKTWISSEN FUER CO-PILOT UND COCKPIT-PILOT ═══════════════
   Marcel 28.10.2026: dasselbe Wissen wie der Telegram-Bot - Unterlagen-Auswertung,
   Mietpotenzial im Jahr, To-dos, Marktmiete. Der Chat hat keine Werkzeuge; also
   ruft der SERVER dieselben Werkzeugfunktionen (agentWerkzeuge.js) und legt das
   Ergebnis in den Kontext. Was der Browser schickt, bestimmt nur WELCHES Objekt
   (objekt_id) - gelesen wird aus der Datenbank des angemeldeten Nutzers.
   Die Marktmiete laeuft nur, wenn die Frage danach klingt (Erkenner unten), weil
   sie bis zu fuenf Abrufe im mb-Dienst braucht - alle ohne Kontingent. */
const _MIETFRAGE = /(markt|aktuell\w*|ortsüblich\w*|ortsueblich\w*|üblich\w*|ueblich\w*|durchschnittlich\w*|vergleichs)\s*-?\s*miete|mietpreis|mietniveau|miete\s+(?:für|fuer|in|bei)\b|was\s+(?:kostet|zahlt)\s+man\s+(?:an\s+)?miete|€\s*\/\s*m²\s+miete/i;
function _mietArgs(msg, obj) {
  const t = String(msg || '');
  const a = {};
  const plz = t.match(/\b(\d{5})\b/); if (plz) a.plz = plz[1];
  for (const ort of t.matchAll(/(?:^|\s)(?:in|im|für|fuer|bei)\s+([A-ZÄÖÜ][\wäöüß.-]*[\wäöüß](?:[ -](?:an der |am |im |in der |bei )?[A-ZÄÖÜ][\wäöüß.-]*[\wäöüß])?)/g)) {
    if (/^(ETWs?|EFHs?|MFHs?|ZFHs?|DHH|Eigentumswohnung\w*|Wohnung\w*|Haus|Häuser|Euro|Mehrfamilien\w*|Einfamilien\w*|Zweifamilien\w*|Reihen\w*|Doppel\w*)\b/i.test(ort[1])) continue;
    a.ort = ort[1]; break;
  }
  const m2 = t.match(/(\d{2,4}(?:[.,]\d+)?)\s*(?:m²|qm|m2|quadratmeter)/i); if (m2) a.wohnflaeche = Number(m2[1].replace(',', '.'));
  const art = t.match(/\b(ETWs?|Eigentumswohnung\w*|Wohnung\w*|EFH|Einfamilienh\w*|ZFH|Zweifamilienh\w*|MFH|Mehrfamilienh\w*|DHH|Doppelh\w*|Reihenh\w*)\b/i); if (art) a.objektart = art[1];
  const bj = t.match(/\b(?:baujahr|bj\.?)\s*((?:19|20)\d\d)\b/i); if (bj) a.baujahr = Number(bj[1]);
  if (obj && !a.plz && !a.ort) { a.plz = obj.plz || undefined; a.ort = obj.ort || undefined; if (!a.objektart) a.objektart = obj.objart; if (!a.wohnflaeche && obj.wfl) a.wohnflaeche = obj.wfl; if (!a.baujahr && obj.baujahr) a.baujahr = obj.baujahr; }
  return (a.plz || a.ort) ? a : null;
}
/* v5770 · Steuerwerte je Jahr für den Co-Piloten: gerechnete Jahreswerte (tax_records, nur Vorjahr bis nächstes Jahr, damit der
   Prompt klein bleibt) und die Werte, die aus Belegen, Bescheinigungen oder von Hand je Jahr angesetzt sind (_tax_overrides,
   Schlüssel y<Jahr>). Feldnamen werden in die Wörter der Anlage V übersetzt (anlage-v-kern.js), Beträge unverändert. */
const _STEUER_FELD_WORT = {
  einnahmen_km: 'Mieteinnahmen (Kaltmiete)', einnahmen_nk: 'Umlagen', afa: 'Gebäude-AfA', sonst_bewegl_wg: 'AfA bewegliche Wirtschaftsgüter',
  schuldzinsen: 'Schuldzinsen', bereitstellung: 'Bereitstellungszinsen', erhaltungsaufwand: 'Erhaltungsaufwand',
  nk_umlf: 'umgelegte Kosten', nk_n_umlf: 'nicht umlagefähige Nebenkosten', hausverwaltung: 'Hausverwaltung', kontofuehrung: 'Kontoführung',
  betr_sonst: 'sonstige Betriebskosten (z. B. Grundsteuer, Versicherung)', verw_sonst: 'sonstige Verwaltungskosten', steuerber: 'Steuerberatung',
  fahrtkosten: 'Fahrtkosten', sonst_kosten: 'sonstige Werbungskosten', notar_grundschuld: 'Notar und Grundbuch Grundschuld',
  vermittlung: 'Vermittlungsprovision Darlehen', finanz_sonst: 'sonstige Geldbeschaffungskosten'
};
async function _copilotSteuerJahre(query, oid, uid, daten) {
  const heute = new Date().getFullYear();
  const r = await query('SELECT t.year, t.einnahmen_vv, t.schuldzinsen, t.afa, t.bewirtschaftung, t.sanierung_erhaltungsaufwand, t.sonstige_werbungskosten, t.immo_result '
    + 'FROM tax_records t JOIN objects o ON o.id = t.object_id WHERE t.object_id = $1 AND o.user_id = $2 AND t.year BETWEEN $3 AND $4 ORDER BY t.year', [oid, uid, heute - 1, heute + 1]);
  const n = (x) => (x == null ? null : Math.round(Number(x) * 100) / 100);
  const jahre = r.rows.map((z) => ({ jahr: z.year, einnahmen: n(z.einnahmen_vv), schuldzinsen: n(z.schuldzinsen), afa: n(z.afa),
    bewirtschaftung: n(z.bewirtschaftung), erhaltung: n(z.sanierung_erhaltungsaufwand), sonstige_werbungskosten: n(z.sonstige_werbungskosten), ergebnis_vv: n(z.immo_result) }));
  const ov = daten && daten._tax_overrides && typeof daten._tax_overrides === 'object' ? daten._tax_overrides : {};
  const angesetzt = [];
  Object.keys(ov).forEach((k) => {
    const m = /^y(\d{4})$/.exec(k); const o = ov[k];
    if (!m || !o || typeof o !== 'object') return;
    const werte = {};
    Object.keys(o).forEach((f) => { const v = Number(o[f]); if (Number.isFinite(v) && v !== 0) werte[_STEUER_FELD_WORT[f] || f] = Math.round(v * 100) / 100; });
    if (Object.keys(werte).length) angesetzt.push({ jahr: +m[1], werte });
  });
  angesetzt.sort((a, b) => a.jahr - b.jahr);
  let belege = [];
  try {
    const b = await query("SELECT (meta->>'jahr') AS jahr, count(*)::int AS anzahl, string_agg(name, ', ' ORDER BY name) AS namen FROM dateien "
      + "WHERE object_id = $1 AND user_id = $2 AND deleted_at IS NULL AND ordner = 'Belege' GROUP BY 1 ORDER BY 1", [oid, uid]);
    belege = b.rows.map((z) => ({ jahr: z.jahr ? +z.jahr : null, anzahl: z.anzahl, dateien: String(z.namen || '').slice(0, 300) }));
  } catch (e) { belege = []; }
  if (!jahre.length && !angesetzt.length && !belege.length) return null;
  return {
    gerechnet: jahre,
    aus_belegen_angesetzt: angesetzt,
    belege_in_der_ablage: belege,
    hinweis: 'gerechnet = Steuerrechnung je Jahr in DealPilot (Euro). aus_belegen_angesetzt = Werte, die für das Jahr aus Belegen, '
      + 'Bescheinigungen (z. B. Zinsbescheinigung der Bank) oder von Hand angesetzt sind, sie gehen der Rechnung vor. '
      + 'Bei Fragen nach Zinsen, Erhaltung oder Kosten eines Jahres zuerst aus_belegen_angesetzt nennen, dann die Rechnung. Keine Steuerberatung.'
  };
}

async function _copilotObjektwissen(uid, payload) {
  const { query } = require('../db/pool');
  const ctx0 = payload.context && typeof payload.context === 'object' ? payload.context : null;
  if (!ctx0 || !uid) return;
  const W = require('../services/agentWerkzeuge');
  const fn = (n) => (W.finde(n) || {}).fn;
  const wctx = { userId: uid, letzteListe: null, letztesObjekt: null, protokoll: [], merkeObjekt() {}, merkeListe() {} };
  const wissen = {};
  const istPortfolio = payload.kontextArt === 'portfolio' || ctx0.art === 'portfolio';
  const oid = !istPortfolio && /^[0-9a-f-]{36}$/i.test(String(ctx0.objekt_id || '')) ? String(ctx0.objekt_id) : null;
  let objDaten = null;
  try {
    if (oid) {
      const u = await fn('objekt_unterlagen')(wctx, { id: oid });
      if (u && u.gefunden) {
        wissen.unterlagen = u.vorhanden ? Object.assign({}, u, { gefunden: undefined, id: undefined }) : { vorhanden: false, so_sagen: u.so_sagen };
        const r = await query('SELECT data FROM objects WHERE id = $1 AND user_id = $2', [oid, uid]);
        objDaten = r.rows[0] ? r.rows[0].data : null;
        const p = await fn('portfolio_potenzial')(wctx, { id: oid });
        if (p && p.anzahl) wissen.mietpotenzial_dieses_jahr = { jahr: p.jahr, objekt: p.objekte[0], hinweis: p.hinweis };
        const t = await fn('portfolio_todos')(wctx, { id: oid });
        if (t && t.anzahl) wissen.todos = { liste: t.objekte[0].todos, hinweis: t.hinweis };
        /* v5770 · Funktionscheck 02.12.2026 (TEIL2, Co-Pilot): „Schuldzinsen 2026 laut Zinsbescheinigung“ und „Erhaltung 2026
           aus Belegen“ beantwortete er mit „kann ich nicht abrufen“ bzw. „liegt nicht vor“, obwohl 34.979,17 € und 17.121,72 €
           angesetzt waren. Die Steuerwerte je Jahr (tax_records) und die aus Belegen bzw. Bescheinigungen angesetzten Werte
           (data._tax_overrides) reisten nicht mit. */
        try { const sj = await _copilotSteuerJahre(query, oid, uid, objDaten); if (sj) wissen.steuer_je_jahr = sj; } catch (e) { /* ohne Steuerwerte weiter */ }
      }
      /* v4190 · Marcel 23.11.2026: EIN Co-Pilot. Bei einer Frage nach Verwaltungsdaten (Mieter, Erhoehung, Belege, Darlehen …)
         und verknuepftem Objekt legt der Server das ViVi-Wissen dazu (services/vivi/viviAuskunft.js copilotWissen:
         Plan-Merkmal vivi ab Investor, Mieter abgekuerzt, Freitext geschwaerzt, 5-min-Zwischenspeicher). Keine ViVi-Frage = keine Anfrage. */
      try {
        const _viviZugang = require('../services/vivi/viviZugang');   /* v4350 · Plan-Merkmal */
        const vw = await require('../services/vivi/viviAuskunft').copilotWissen(uid, oid, payload.message,
          { darf: function () { return _viviZugang.darf({ id: uid }); } });
        if (vw) wissen.vivi = vw;
      } catch (e) { wissen.vivi = { ok: false, fehler: 'ViVi nicht lesbar' }; }
    } else if (istPortfolio) {
      const r = await query('SELECT id, data FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no NULLS LAST, created_at', [uid]);
      const ow = require('../services/objektWissen');
      const je = [];
      r.rows.forEach((z) => { const u = ow.unterlagen(z.data, { kurz: true }); if (u) je.push(Object.assign({ id: z.id, adresse: ow.adresse(z.data) }, u)); });
      if (je.length) wissen.unterlagen_je_objekt = je.slice(0, 25);
      /* Gekuerzt fuer den Prompt (gemessen: ungekuerzt 64.556 Zeichen bei 33 Objekten) - je
         Position nur Grund, Wohnung, Betrag, Zeitpunkt; Einzelheiten liefern die Bot-Werkzeuge. */
      const p = await fn('portfolio_potenzial')(wctx, {});
      if (p && p.objekte) p.objekte = p.objekte.map((o) => ({ adresse: o.adresse, stand: o.stand, in_diesem_jahr: o.in_diesem_jahr,
        positionen: o.positionen.slice(0, 4).map((x) => ({ art: x.art, einheit: x.einheit, mehr_monat: x.mehr_monat, verlangbar_ab: x.verlangbar_sofort ? 'sofort' : (x.verlangen_ab || null), wirksam_ab: x.wirksam_ab || null, termin: x.ab_text })),   /* v3028 */
        weitere_positionen: o.positionen.length > 4 ? o.positionen.length - 4 : undefined }));
      wissen.mietpotenzial_dieses_jahr = p;
      /* Mieterhoehungen stehen schon im Potenzial - je Objekt eine Sammelzeile statt einer je Wohnung */
      const t = await fn('portfolio_todos')(wctx, {});
      if (t && t.objekte) t.objekte = t.objekte.map((o) => {
        const miete = o.todos.filter((x) => x.art === 'Miete');
        const rest = o.todos.filter((x) => x.art !== 'Miete').map((x) => ({ art: x.art, was: String(x.was).slice(0, 170), faellig: x.faellig || undefined }));
        if (miete.length) rest.unshift({ art: 'Miete', was: miete.length + ' Mieterhöhung(en) möglich - Einzelheiten unter mietpotenzial_dieses_jahr' });
        return { adresse: o.adresse, anzahl: o.anzahl, todos: rest.slice(0, 6), weitere: rest.length > 6 ? rest.length - 6 : undefined };
      });
      wissen.todos = t;
    }
    if (_MIETFRAGE.test(String(payload.message || ''))) {
      const d = objDaten || {};
      const args = _mietArgs(payload.message, oid ? { plz: d.plz, ort: d.ort, objart: d.objart, wfl: d.wfl, baujahr: d.baujahr } : null);
      if (args) wissen.marktmiete = await fn('marktmiete')(wctx, args);
    }
  } catch (e) { wissen.fehler = 'Objektwissen nicht vollständig lesbar: ' + e.message; }
  if (Object.keys(wissen).length) {
    wissen.hinweis = 'Objektwissen aus DealPilot (serverseitig gelesen, Stand je Teil): Unterlagen-Auswertung, Mietpotenzial '
      + 'dieses Jahres, offene Punkte (To-dos), Steuerwerte je Jahr (steuer_je_jahr), ggf. Marktmiete mit allen Quellen. Beträge unverändert übernehmen, Quelle und Stand '
      + 'nennen; bei der Marktmiete jede Quelle einzeln, kein Mittelwert, keine Anbieternamen.'
      + (wissen.vivi ? ' Unter vivi stehen Daten aus der Hausverwaltung ViVi (Mietverhältnisse, Mietverlauf, Belege, Vorgänge, Handwerker, Darlehen): Quelle „laut ViVi“ nennen, Mieter nur so abgekürzt wie geliefert (z. B. Hr. M.), nie nach vollen Namen oder Kontaktdaten fragen.' : '');
    payload.context.objektwissen = wissen;
  }
}

router.post('/copilot', authenticate, async (req, res, next) => {
  try {
    const uid = req.user && req.user.id;
    const limit = await _copilotLimit(uid);
    const used = (await kiVerbrauch.tagStand(uid)).copilot;   /* v3318 · persistent */
    if (used >= limit) {
      return res.status(429).json({ error: 'copilot_rate_limited', message: 'Co-Pilot-Tageslimit erreicht (' + limit + '/Tag). Morgen wieder verfuegbar.' });
    }

    const payload = req.body || {};
    const userApiKey = (typeof payload.userApiKey === 'string' && payload.userApiKey.startsWith('sk-')) ? payload.userApiKey : null;
    delete payload.userApiKey;

    if (!config.openai.apiKey && !userApiKey) {
      return res.status(503).json({ error: 'Kein OpenAI-API-Key verfuegbar.', needs_user_key: true });
    }
    if (!payload.message || !String(payload.message).trim()) {
      return res.status(400).json({ error: 'message fehlt.' });
    }

    await _copilotObjektwissen(uid, payload);   /* v3025 */
    const result = await openaiService.copilotChat(payload, { userApiKey });
    try { await kiVerbrauch.tagErhoehen(uid, 1, 0); } catch (e) { console.warn('[ai] Tageszaehler Co-Pilot:', e.message); }
    res.json(result);
  } catch (err) {
    if (err.code === 'NO_API_KEY') return res.status(503).json({ error: err.message, needs_user_key: true });
    if (err.status === 401) return res.status(401).json({ error: err.message, key_source: err.keySource, needs_user_key: err.keySource === 'user' });
    if (err.status) return res.status(502).json({ error: 'OpenAI-Fehler: ' + err.message });
    next(err);
  }
});
/* v585-copilot-route END */

/* ─────────────────────────────────────────────────────────────────────
 * v1008-beleg: POST /api/v1/ai/extract-beleg — KI-Beleg-Import (Vision).
 * Body: { belege: [ { name, images:[dataURL] } ] }. Plan-Gate Investor+/Pro.
 * 1 Import-Lauf = 1 L Kerosin (nur wenn mindestens ein Beleg gelesen wurde).
 * ───────────────────────────────────────────────────────────────────── */
router.post('/extract-beleg', authenticate, extractLimiter, async (req, res, next) => {
  try {
    /* v1230 · Plan-Gate: Investor+ / Pro / Partner.
       Bis hierher stand hier eine Direktabfrage auf `subscriptions`, und die
       kennt `plan_trials` nicht. Gemessen am 04.09.2026 auf Staging: acht
       Nutzer mit aktivem pro-Test, deren subscriptions-Zeile `starter` sagt
       oder gar nicht existiert — die bekamen hier 403, mitten in einer
       Testphase, die ihnen Pro zusagt.

       getEffectivePlan() liest die Testphase mit und ist die einzige
       Funktion, die alle Quellen kennt. Faellt sie aus, gilt weiter `free`
       — im Zweifel gesperrt, nicht im Zweifel offen. */
    let plan = 'free';
    try {
      const eff = await require('../services/subscriptionService').getEffectivePlan(req.user.id);
      if (eff && eff.plan_id) plan = String(eff.plan_id);
    } catch (e) { /* plan bleibt 'free' */ }
    if (plan === 'free' || plan === 'starter') {
      return res.status(403).json({ error: 'Der KI-Beleg-Import ist ab dem Investor-Plan verfuegbar.' });
    }
    const belege = (req.body && Array.isArray(req.body.belege)) ? req.body.belege : [];
    /* v1406: 'wk' liest laufende Werbungskosten (Hausgeld, Nebenkosten-
       abrechnung, Grundsteuer) statt Anschaffungskosten. Alles andere
       faellt auf den bisherigen Modus zurueck - ein unbekannter Wert darf
       nicht dazu fuehren, dass gar nichts gelesen wird. */
    const _modus = (req.body && req.body.modus === 'wk') ? 'wk' : 'ak';
    if (!belege.length) return res.status(400).json({ error: 'Keine Belege uebergeben.' });
    if (belege.length > 40) return res.status(400).json({ error: 'Zu viele Belege pro Lauf (max. 40).' });

    /* v1183: keine Vorabpruefung mehr — der Beleg-Import ist im Plan
       enthalten. Die Begrenzung auf 40 Belege je Lauf steht darueber und
       bleibt die eigentliche Schranke. */

    const userApiKey = (req.body && req.body.userApiKey) || undefined;
    const results = [];
    let okCount = 0;
    for (let i = 0; i < belege.length; i++) {
      const b = belege[i] || {};
      const imgs = Array.isArray(b.images) ? b.images : [];
      const nm = b.name || ('Beleg ' + (i + 1));
      if (!imgs.length) { results.push({ name: nm, ok: false, error: 'keine Bilddaten' }); continue; }
      try {
        /* v3154e · die exakte Textebene je PDF-Seite aus dem Browser (wird im Dienst geschwärzt) */
        const texte = Array.isArray(b.texte) ? b.texte.slice(0, imgs.length).map(function (t) { return typeof t === 'string' ? t.slice(0, 20000) : ''; }) : null;
        const out = await openaiService.extractBeleg(imgs, { userApiKey, modus: _modus, texte: texte, bildErlaubt: b.bild === true && belege.length === 1 });   /* v3166 · nur Einzelbeleg auf Klick */
        const positionen = (out && Array.isArray(out.positionen)) ? out.positionen : [];
        results.push({ name: nm, ok: positionen.length > 0, positionen: positionen, pages: (out && out.pages) || imgs.length, diag: (out && out.diag) || '',
          rechnungsbetrag: (out && out.rechnungsbetrag) || null,
          objekt_anschrift: (out && out.objekt_anschrift) || null,   /* v4930 */
          rechnungsnummer: (out && out.rechnungsnummer) || null,   /* v5920 · Abgleich mit ViVi */
          sicherheit: (out && out.sicherheit) || null, zweitlesung: (out && out.zweitlesung) || null, summe: (out && out.summe) != null ? out.summe : null });   /* v3156 */
        if (positionen.length > 0) okCount++;
      } catch (e) {
        results.push({ name: nm, ok: false, error: (e && e.message) ? String(e.message).slice(0, 160) : 'Lesefehler', diag: 'Fehler: ' + ((e && e.message) ? String(e.message).slice(0, 120) : '') });
      }
    }

    // 1 L pro Lauf — nur wenn mindestens ein Beleg erfolgreich gelesen wurde.
    let charged = false;
    if (okCount > 0) {
      try {
        await aiCreditsService.logExtract(req.user.id, 'extract-beleg'); const c = { ok: true }; /* v1183: im Plan enthalten */
        charged = !!(c && c.ok);
      } catch (e) { /* Abbuchung fehlgeschlagen -> nicht blockierend */ }
    }

    return res.json({ results: results, ok_count: okCount, charged: charged });
  } catch (err) { next(err); }
});


/* v3350 · Kontingent der Dokument-Auswertungen: Stand und Reservierung vor dem Einlesen */
router.get('/kontingent', _authRoh, function (req, res) {
  res.json(extractLimiter._stand(extractLimiter._key(req)));
});
router.post('/kontingent/reservieren', _authRoh, function (req, res) {
  const anzahl = req.body && req.body.anzahl;
  res.json(extractLimiter._reservieren(extractLimiter._key(req), anzahl));
});

module.exports = router;

/* ── v1793 · DAS CO-PILOT-TAGESLIMIT WIRD GETEILT ────────────────────────
 *
 * Der Telegram-Bot ruft `copilotChat` auf demselben Weg wie der Browser.
 * Haette er einen eigenen Zaehler, koennte ein Nutzer BEIDE ausschoepfen —
 * bei `free` also 20 statt 10 Antworten am Tag.
 *
 *   > Zwei Waechter mit zwei Zaehlern sind kein Limit, sondern zwei
 *   > Limits. Genau diese Bauart hat uns schon einmal einen Partner vor
 *   > einer Tuer sitzen lassen, die der Client ihm geoeffnet hatte.
 *
 * Deshalb kein zweiter Zaehler, sondern DIESER hier — als kleine
 * Schnittstelle neben dem Router. `verbrauchen()` fragt und zaehlt in
 * einem Schritt, damit niemand das Zaehlen vergessen kann. */
module.exports.copilotKontingent = {
  async verbrauchen(uid) {
    const limit = await _copilotLimit(uid);
    /* v3318 · fragen und zaehlen in EINEM Schritt, in der Datenbank */
    const r = await kiVerbrauch.tagVerbrauchen(uid, limit);
    return { ok: r.ok, limit: limit, benutzt: r.benutzt };
  }
};

/* v3025 · fuer tools/agent-pruefung/pruef-objektwissen.js: derselbe Weg wie die Route */
module.exports.copilotObjektwissen = _copilotObjektwissen;
module.exports.copilotSteuerJahre = _copilotSteuerJahre;   /* v5860 · Claude (MCP) Werkzeug steuer_je_jahr */

/* v3295 · Flow Investor Punkt 2 (services/flowOfferte.js): derselbe Marktbericht-Verlauf wie /analyze */
module.exports.mbHistoryFor = _mbHistoryFor;
