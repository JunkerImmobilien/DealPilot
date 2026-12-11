'use strict';
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const { testConnection, pool } = require('./db/pool');
const { errorHandler, notFoundHandler } = require('./middleware/errors');

const authRoutes = require('./routes/auth');
const registerWithVerifyRoutes = require('./routes/registerWithVerify');
const objectRoutes = require('./routes/objects');
const userRoutes = require('./routes/users');
const healthRoutes = require('./routes/health');
const planRoutes = require('./routes/plans');
const subscriptionRoutes = require('./routes/subscription');
const taxRecordsRoutes = require('./routes/taxRecords');
const stripeWebhookRoutes = require('./routes/stripeWebhook');
const aiRoutes = require('./routes/ai');
const marketRatesRoutes = require('./routes/marketRates');
const betaSignupRoutes = require('./routes/betaSignup');
const dealActionRoutes = require('./routes/dealAction');
const feedbackRoutes = require('./routes/feedback');
const scrapeRoutes = require('./routes/scrape');
const rndRequestRoutes = require('./routes/rndRequest');  // V186: RND-Anfrage-Endpoint
const adminRoutes = require('./routes/admin');  // V194: Admin-Dashboard
const creditsRoutes = require('./routes/credits');  // V197: KI-Credit-Käufe
const resellerRoutes = require('./routes/reseller');  // V200: Reseller-Anfragen
const avmRoutes = require('./routes/avm');  // V326: AVM-Integration
const marktberichtRoutes = require('./routes/marktbericht');  // v539: Marktbericht-Proxy
const passesRoutes = require('./routes/passes');  // qb-shared-pass
const networkRoutes = require('./routes/network');  // v852-network

const app = express();

// ── Trust proxy (for correct req.ip behind reverse proxies) ──
app.set('trust proxy', 1);

// ── Security headers ───────────────────────────────
app.use(helmet({
  // Allow CORS to work properly
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

/* v5860 · DealPilot fuer Claude (MCP-Connector): /mcp, /oauth2/*, /.well-known/oauth-* - VOR cors() (eigene CORS-Kopfzeilen,
   claude.ai und der MCP-Inspector rufen ohne bzw. mit fremdem Origin) und VOR dem allgemeinen Limiter (claude.ai ruft fuer
   viele Nutzer von denselben IPs; hier zaehlt der Zugang, routes/mcpServer.js). */
app.use(require('./routes/mcpServer'));
/* v6010 · Hub-Assistent ruft DealPilot-Werkzeuge (POST /api/v1/hub/mcp, HMAC mit DP_HUB_SECRET) und Alexa-Skill
   (POST /api/v1/alexa, Amazon-Signatur). Beide VOR express.json(): signiert ist der rohe Rumpf. Server zu Server, ohne CORS. */
app.use(require('./routes/hubMcp'));
app.use(require('./routes/alexa'));
/* v6030 · Hochladen aus der DealPilot-Ansicht im Chat (MCP App): ohne Anmeldung, nur mit Fenster-Schlüssel, eigene CORS-Kopfzeilen
   nur für die Ursprünge der Hosts. VOR cors(), das fremde Ursprünge sonst mit Fehler abweist (services/mcp/dokumente.js fensterRouter). */
app.use('/api/v1/mcp-einlesen/fenster', rateLimit({ windowMs: 60000, max: 30 }), require('./services/mcp/dokumente').fensterRouter());

// ── CORS ───────────────────────────────────────────
app.use(cors({
  origin: function (origin, callback) {
    // Allow no-origin (e.g., mobile apps, curl) and configured origins
    if (!origin || config.cors.origins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error('CORS: origin not allowed: ' + origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ── Stripe Webhook (MUST be before express.json() - needs raw body) ──
app.use('/api/v1/webhooks/stripe', stripeWebhookRoutes);
/* hp-evalion-1 · Homepage -> Ersteinschaetzung des Gutachterpartners, eigene Unterschrift (HMAC) statt Sitzung.
   VOR express.json: die Unterschrift haengt an den exakten Rohbytes. Schutz in services/homepageEvalion.js. */
app.use('/api/v1/remaining-useful-life/initial-assessment-requests', require('./routes/homepageEvalion'));
/* hp-rnd-1 (v7490) · Restnutzungsdauer fuer den Homepage-Server, gleicher Schutz wie oben, kein Kontingent.
   VOR express.json (Rohbytes) und vor /api/v1/rechenkerne (dort gilt die Sitzung). */
app.use('/api/v1/rechenkerne/rnd/homepage', require('./routes/homepageRnd'));

// ── Body parsing ────────────────────────────────────
// Big limit because photos are stored as base64 inside data
app.use(express.json({ limit: '50mb' }));
/* v3318 · je Anfrage ein KI-Vorgang (Nutzer, Weg) fuer ki_verbrauch und den Monatsdeckel.
   Direkt NACH dem Koerper-Parser: dessen Strom-Ereignisse verlieren den AsyncLocalStorage sonst. */
app.use(require('./services/kiVerbrauch').middleware);

// ── Rate limiting (skip health checks) ──────────────
/* ══════════════════════════════════════════════════════════════════════
   v1366 · DAS LIMIT HAENGT AM KONTO, NICHT AN DER LEITUNG
   ══════════════════════════════════════════════════════════════════════
   B3 aus Marcels Schutz-Lastenheft verlangt Anomalie-Erkennung JE
   ACCOUNT. Bis hierher zaehlte express-rate-limit nach IP - mit zwei
   Folgen, beide am 13.09.2026 gemessen:

   1. ZU ENG FUER ECHTE ARBEIT. Ein Seitenstart samt drei geoeffneten
      Objekten erzeugt 57 API-Anfragen in 24 Sekunden. Das Limit stand
      bei 100 pro Minute (printenv im Container - NICHT die 200/900 s aus
      config.js, die dort als Default stehen).

   2. MEHRERE MITARBEITER TEILEN SICH EINEN ZAEHLER. Hinter einem
      Firmenanschluss laufen alle ueber dieselbe IP. Zwei Kollegen
      gleichzeitig, und einer bekommt 429 - ohne etwas falsch gemacht zu
      haben.

   Beides loest derselbe Griff: wer eingeloggt ist, wird unter seiner
   Nutzerkennung gezaehlt und bekommt ein deutlich groesseres Kontingent.
   Wer nicht eingeloggt ist, bleibt bei der IP und beim engen Limit -
   dort ist Vorsicht richtig.

   DER SCHLUESSEL WIRD NICHT VERIFIZIERT, NUR GELESEN. Die Zaehlung
   laeuft vor jeder Route, also vor `authenticate`. Ein gefaelschter
   Token traefe damit einen fremden Zaehler-Eimer - schaden kann er
   nicht, denn die Route selbst prueft ihn weiterhin richtig und lehnt
   ihn ab. Wer mit fremder Kennung zaehlt, verbraucht nur Anfragen, die
   er ohnehin nicht beantwortet bekommt.

   HIER STAND EIN TOTER SCHALTER. Das Objekt trug `skip` ZWEIMAL:

     skip: function (req) { ...Authorization vorhanden -> nicht limitieren... }
     standardHeaders: true,
     legacyHeaders: false,
     skip: (req) => req.path.startsWith('/health')

   In JavaScript gewinnt die zweite Eigenschaft. Die Ausnahme aus v395
   (Commit 94e4f6f, 01.06.2026) war damit seit ueber drei Monaten
   wirkungslos - die Datei sagte das Gegenteil von dem, was sie tat. Fuer
   den Schutz war der Zufallszustand der bessere; jetzt steht es
   ausdruecklich da.
   ══════════════════════════════════════════════════════════════════════ */
const jwtUtil = require('./utils/jwt');
const securityEvents = require('./services/securityEventService');

/* Wie oft ist dieser Schluessel in der letzten Stunde angelaufen? Nur im
   Arbeitsspeicher - beim Neustart faengt die Zaehlung von vorn an, und das
   ist richtig so: die dauerhafte Wahrheit steht in security_events, hier
   liegt nur, was fuer die Einstufung des naechsten Ereignisses gebraucht
   wird. Ein Eintrag je Konto, aufgeraeumt sobald er eine Stunde alt ist. */
const _limitGedaechtnis = new Map();
setInterval(() => {
  const grenze = Date.now() - 60 * 60 * 1000;
  for (const [k, v] of _limitGedaechtnis) {
    if (v.seit < grenze) _limitGedaechtnis.delete(k);
  }
}, 15 * 60 * 1000).unref();


/* v3157 · Anfrage mit API-Schlüssel (dpk_…)? */
function _hatApiKey(req) {
  const k = req.headers && req.headers['x-api-key'];
  return typeof k === 'string' && /^dpk_/.test(k);
}

/* Wer ist das? Gibt die Nutzerkennung zurueck oder null. */
function _kontoAusToken(req) {
  try {
    const h = req.headers && req.headers.authorization;
    if (!h) return null;
    const m = /^Bearer\s+(.+)$/i.exec(h);
    if (!m) return null;
    const p = jwtUtil.verify(m[1]);
    return (p && p.userId) ? String(p.userId) : null;
  } catch (e) {
    /* abgelaufen oder gefaelscht - dann zaehlt die IP, und die Route
       lehnt die Anfrage ohnehin ab. */
    return null;
  }
}

/* Bei IPv6 bekommt ein einzelner Anschluss ein ganzes /64-Netz - wer
   darin die Adresse wechselt, haette sonst jedes Mal einen frischen
   Zaehler. Deshalb wird auf die ersten vier Bloecke gekuerzt. IPv4
   bleibt, wie es ist. */
function _ipSchluessel(ip) {
  const roh = String(ip || 'unbekannt');
  if (roh.indexOf(':') < 0) return roh;              /* IPv4 */
  const ohneV4 = roh.replace(/^::ffff:/i, '');
  if (ohneV4.indexOf(':') < 0) return ohneV4;        /* IPv4 in IPv6-Schreibweise */
  return ohneV4.split(':').slice(0, 4).join(':') + '::/64';
}

const LIMIT_KONTO = parseInt(process.env.RATE_LIMIT_MAX_ACCOUNT || '600', 10);

/* ══════════════════════════════════════════════════════════════════════
   v1371 (B11) · AUSNAHMEN — befreit vom Limit, NICHT vom Protokoll

   Marcels Auflage: „Administratoren, Entwickler und ausdruecklich
   freigeschaltete Testkonten muessen weiterarbeiten koennen ... Ausnahmen
   muessen rollenbasiert umgesetzt und trotzdem protokolliert werden."

   Der zweite Halbsatz ist der wichtige. Eine Ausnahme ohne Protokoll
   waere ein blinder Fleck: genau die Konten mit den weitesten Rechten
   waeren die, ueber die niemand etwas weiss. Hier wird deshalb nur der
   BREMSKLOTZ entfernt, nicht die Beobachtung.

   WARUM EIN CACHE: die Ausnahme steht in der Datenbank, der Limiter
   laeuft vor JEDER Anfrage. Eine Abfrage je Anfrage waere genau die
   Sorte Kosten, die das Schutzsystem vermeiden soll. Fuenf Minuten
   Gueltigkeit sind ein vertretbarer Kompromiss - wer eine Ausnahme
   setzt, wartet hoechstens fuenf Minuten auf ihre Wirkung.
   ══════════════════════════════════════════════════════════════════════ */
const _ausnahmen = new Map();      /* userId -> { frei: bool, bis: ms } */
const AUSNAHME_TTL = 5 * 60 * 1000;

function _ausnahmeBekannt(konto) {
  const e = _ausnahmen.get(konto);
  return (e && e.bis > Date.now()) ? e.frei : null;
}

async function _ausnahmeLaden(konto) {
  try {
    const r = await require('./db/pool').query(
      'SELECT security_exempt, role FROM users WHERE id = $1', [konto]);
    /* Rollen, die von Haus aus befreit sind - sie muessen arbeiten
       koennen, auch wenn gerade jemand das Limit ausreizt. */
    const rolle = r.rows[0] && r.rows[0].role;
    const frei = !!(r.rows[0] && (r.rows[0].security_exempt ||
                    rolle === 'owner' || rolle === 'admin' || rolle === 'developer'));
    _ausnahmen.set(konto, { frei, bis: Date.now() + AUSNAHME_TTL });
    return frei;
  } catch (e) {
    /* Im Zweifel NICHT befreien - eine Ausnahme, die aus einem Fehler
       entsteht, ist keine. */
    _ausnahmen.set(konto, { frei: false, bis: Date.now() + 30 * 1000 });
    return false;
  }
}



const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  /* v3157 · Schnittstellen-Prüfung 03.11.2026: ein API-Schlüssel (x-api-key) lief in das IP-Limit
     (200 je 15 min), obwohl er sein eigenes Limit hat (120/min, middleware/auth.js). Für Anfragen mit
     Schlüssel gilt hier 1.800 je 15 min je IP - genau 120/min; die Kennung bleibt die IP, damit
     erfundene Schlüssel nicht je Versuch einen frischen Zähler bekommen. */
  max: (req) => (_kontoAusToken(req) ? LIMIT_KONTO : (_hatApiKey(req) ? 1800 : config.rateLimit.max)),
  keyGenerator: (req) => {
    const konto = _kontoAusToken(req);
    if (konto) return 'u:' + konto;
    if (_hatApiKey(req)) return 'k:' + _ipSchluessel(req.ip);
    return 'ip:' + _ipSchluessel(req.ip);
  },
  /* Die eingebaute Pruefung warnt bei einem eigenen keyGenerator, weil
     man dabei leicht die IPv6-Praefixe vergisst. Genau das erledigt
     `_ipSchluessel` - deshalb ist die Warnung hier abgestellt und nicht
     ueberhoert. Die Version im Container (express-rate-limit 7.5)
     exportiert keinen `ipKeyGenerator`, sonst waere der der Weg. */
  /* v1366b: der Schluessel heisst in 7.5 schlicht `ip` - mein erster
     Versuch (keyGeneratorIpFallback) ist dort unbekannt und erzeugte beim
     Start eine ValidationError-Zeile im Log. Eine Fehlermeldung, die
     immer dasteht, wird nicht gelesen. */
  validate: { ip: false },

  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    if (req.path.startsWith('/health')) return true;

    /* v1371: Ausnahmen ueberspringen das Limit - aber nur, wenn die
       Antwort schon im Cache liegt. `skip` ist synchron; eine Abfrage
       ist hier nicht moeglich. Beim ersten Mal wird deshalb normal
       limitiert und die Ausnahme im Hintergrund nachgeladen; ab der
       zweiten Anfrage greift sie. Fuer ein Konto, das dauernd arbeitet,
       ist das eine Anfrage Unterschied. */
    const konto = _kontoAusToken(req);
    if (!konto) return false;

    const bekannt = _ausnahmeBekannt(konto);
    if (bekannt === null) { _ausnahmeLaden(konto); return false; }
    return bekannt;
  },

  /* B3-Vorarbeit: eine Ueberschreitung ist noch kein Verstoss, aber sie
     gehoert protokolliert. Mehr passiert hier bewusst NICHT - Marcels
     Auflage: „Eine technische Auffaelligkeit darf nicht automatisch als
     rechtlich bewiesener Vertragsverstoss behandelt werden." */
  handler: (req, res) => {
    const konto = _kontoAusToken(req);

    /* v1367: das Ereignis geht in die Ablage, nicht nur ins Log. Bis
       hierher stand es in console.warn - fluechtig, beim naechsten
       Rebuild weg, nicht durchsuchbar. Ein Muster ueber Tage erkennt
       man darin nicht.

       Die Stufe steigt mit der Haeufigkeit, NICHT mit der Schwere des
       Pfades: wer einmal ueber das Limit kommt, hat zu schnell
       geklickt; wer es dauernd tut, arbeitet anders. Mehr sagt die
       Stufe nicht - sie ist kein Score und loest nichts aus.

       `await` gibt es hier nicht: der Handler muss antworten, nicht
       warten. Faellt das Schreiben aus, steht es im Log und der Nutzer
       merkt nichts - ein Protokoll darf die Anwendung nicht aufhalten. */
    try {
      const jetzt = Date.now();
      const schluessel = konto ? ('u:' + konto) : ('ip:' + _ipSchluessel(req.ip));
      const zuvor = _limitGedaechtnis.get(schluessel) || { n: 0, seit: jetzt };
      if (jetzt - zuvor.seit > 60 * 60 * 1000) { zuvor.n = 0; zuvor.seit = jetzt; }
      zuvor.n += 1;
      _limitGedaechtnis.set(schluessel, zuvor);

      const stufe = zuvor.n >= 20 ? 'ernst' : (zuvor.n >= 5 ? 'auffaellig' : 'hinweis');

      /* v1370 (B8): NUR an den Schwellen nachrechnen und melden.

         Bei jeder Ueberschreitung `stufeBerechnen()` aufzurufen wuerde
         zwei Datenbankabfragen kosten - bei einem Skript mit tausend
         Anfragen also zweitausend. Die Benachrichtigung wuerde teurer
         als der Vorgang, den sie meldet, und das Problem verschlimmern.

         Die Stufe kann sich nur an den Schwellen aendern (20 und 50, aus
         SCHWELLEN in securityEventService). Genau dort wird geprueft -
         zweimal je Konto und Stunde statt tausendmal. */
      if (konto && (zuvor.n === 20 || zuvor.n === 50)) {
        setImmediate(async () => {
          try {
            const sec = require('./services/securityEventService');
            const alert = require('./services/securityAlert');
            const bewertung = await sec.stufeBerechnen(konto);
            if (bewertung.stufe === 'warnung' || bewertung.stufe === 'hohes_risiko') {
              const u = await require('./db/pool').query(
                'SELECT email FROM users WHERE id = $1', [konto]);
              await alert.stufeMelden({
                userId: konto,
                email: u.rows[0] && u.rows[0].email,
                stufe: bewertung.stufe,
                grund: bewertung.grund,
                vergleich: bewertung.vergleich
              });
            }
          } catch (e) {
            console.warn('[limit] Stufenmeldung fehlgeschlagen:', e.message);
          }
        });
      }


      securityEvents.schreibe({
        userId: konto,
        ipKey: konto ? null : _ipSchluessel(req.ip),
        art: securityEvents.ARTEN.RATE_LIMIT,
        stufe,
        pfad: req.path,
        methode: req.method,
        detail: {
          /* v1371: war das ein befreites Konto? Steht im Protokoll, auch
             wenn es hier nur selten vorkommt - beim allerersten Aufruf,
             bevor der Cache gefuellt ist. */
          ausnahme: _ausnahmeBekannt(konto) === true,
          limit: konto ? LIMIT_KONTO : config.rateLimit.max,

          fenster_s: Math.ceil(config.rateLimit.windowMs / 1000),
          ueberschreitungen_1h: zuvor.n
        }
      });
    } catch (e) {
      console.warn('[limit] Ereignis nicht protokolliert:', e.message);
    }

    res.status(429).json({
      error: 'Zu viele Anfragen in kurzer Zeit. Bitte einen Moment warten.',
      retry_after_s: Math.ceil(config.rateLimit.windowMs / 1000)
    });

  }
});
app.use(limiter);


// Stricter rate limit for auth endpoints (prevent brute-force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
  /* auth-me-1 (06.12.2026): GET /auth/me ist keine Anmeldung. verify-frist.js fragt es alle 10 s ab,
     ein unbestaetigtes Konto verbrauchte so die 20 Versuche in gut 3 Minuten und sperrte jede Anmeldung
     von derselben IP (429). Der allgemeine Limiter (app.use(limiter)) gilt fuer /auth/me weiter. */
  skip: (req) => req.method === 'GET' && req.path === '/me'
});

// ── Routes ─────────────────────────────────────────
app.use('/health', healthRoutes);
app.use('/api/v1/auth', authLimiter, authRoutes);
app.use('/api/v1/auth', registerWithVerifyRoutes);
app.use('/api/v1/auth', require('./routes/checkWeiter'));   // dc-weiter-1 · Übergabe Karte -> App (Code einmalig, 10 min)
// V276.1-route-order: wkAggregate VOR objectRoutes! Sonst matched /:id und Validator wirft 400
app.use('/api/v1/objects', require('./routes/wkAggregate'));  // V276-wk-enabled
app.use('/api/v1/bmf', require('./routes/bmf'));  /* V288-bmf-route-applied */
app.use('/api/v1/tax-snapshots', require('./routes/taxSnapshots'));  // V278-tax-snapshots
app.use('/api/v1/objects', objectRoutes);
app.use('/api/v1/users', userRoutes);
/* v1375 (A5): Einstellungen, die den Geraetewechsel ueberleben muessen -
   erster Nutzer ist der Datenraum, dessen Links bisher nur im
   localStorage lagen. */
app.use('/api/v1/user-settings', require('./routes/userSettings'));
/* v3218 · W-12b: Einwilligung „Erinnerung vor Mieterhöhung" (Standard aus) */
app.use('/api/v1/erinnerungen', require('./routes/erinnerungen'));
app.use('/api/v1/plans', planRoutes);
app.use('/api/v1/subscription', subscriptionRoutes);
app.use('/api/v1/tax-records', taxRecordsRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/market-rates', marketRatesRoutes);
app.use('/api/v1/market-stats', rateLimit({ windowMs: 60000, max: 60 }), require('./routes/marketStats'));   /* v3172 · N121 */
app.use('/api/v1/beta-signup', betaSignupRoutes);
app.use('/api/v1/track', rateLimit({ windowMs: 60000, max: 120 }), require('./routes/track')); // v973
/* v1523: oeffentliche Kennzahlen fuer die Landing - ohne Token, nur Summen. */
app.use('/api/v1/public/stats', rateLimit({ windowMs: 60000, max: 60 }), require('./routes/publicStats'));
/* v3930 · landing-zahlen-live-1: Datenumfang der Landing (amtliche Datenpunkte, Register) - ohne Token, nur Summen. */
app.use('/api/v1/public/datenumfang', rateLimit({ windowMs: 60000, max: 60 }), require('./routes/publicDatenumfang'));
app.use('/api/v1/public/partner-logo', rateLimit({ windowMs: 60000, max: 240 }), require('./routes/partnerLogo'));  // v3299 · Partner-Logos fuer Mails (gehostet statt data:)
/* v3940 · Einzel-Check der Landing ohne Konto (Unterlagen nur im Arbeitsspeicher, Bremsen je Route, bis zur Abnahme nur Staging) */
app.use('/api/v1/public/einzelcheck', require('./routes/publicEinzelcheck'));
app.use('/api/v1/public/newsletter', rateLimit({ windowMs: 60000, max: 60 }), express.urlencoded({ extended: false, limit: '2kb' }), require('./routes/publicNewsletter'));   /* v5630 · Abmeldelink ohne Anmeldung */
app.use('/api/v1/public/hauscheck', require('./routes/publicHausCheck'));   /* v5130 KK6 · Haus-Check 9,99 € (Eigennutzer) */
app.use('/api/v1/deal-action', dealActionRoutes);
app.use('/api/v1/feedback', feedbackRoutes);
app.use('/api/v1/dateien', require('./routes/dateien'));  // v3162 · Unterlagen-Ablage (Ordner, Grenzen je Plan, verschluesselt)
app.use('/api/v1/listing', scrapeRoutes);  // V63.85: URL-Scraper für Quick-Check
app.use('/api/v1/rnd-request', rndRequestRoutes);  // V186: RND-Wizard-Anfrage
app.use('/api/v1/passes', passesRoutes);  // qb-shared-pass
app.use('/api/v1/network-cards', networkRoutes);  // v852-network
app.use('/api/v1/export', require('./routes/exportEncrypt'));
// V276.1-route-order: wkAggregate wurde NACH OBEN verschoben (vor objectRoutes) — siehe oben
app.use('/api/v1/tax-periods', require('./routes/taxPeriods'));  // V259-02: Steuerzeitraeume  // V258-04: WK-Aggregation  // V251-05: Encrypted Export

// V194: Admin-Dashboard
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/credits', creditsRoutes);  // V197
app.use('/api/v1/consent', require('./routes/consent'));  // v2933 - Zustimmungen mit Nachweis
app.use('/api/v1/aktivitaet', rateLimit({ windowMs: 60000, max: 10 }), require('./routes/aktivitaet'));  // v3095 - Online-Dauer je Tag
app.use('/api/v1/wuensche', rateLimit({ windowMs: 60000, max: 60 }), require('./routes/wuensche'));  // v3097 - Umsetzungswuensche der Entwicklungspartner
app.use('/api/v1/api-keys', require('./routes/apiKeys'));
app.use('/api/v1/mcp-einlesen', rateLimit({ windowMs: 60000, max: 60 }), require('./services/mcp/dokumente').router());  // v5980 · Hochlade-Seite für Claude (mcp-hochladen.html)
app.use('/api/v1/mcp-zugaenge', rateLimit({ windowMs: 60000, max: 60 }), require('./routes/mcpZugaenge'));  // v5860 · DealPilot fuer Claude: Zustimmung, Verbundene Apps  // mand v807-api-keys
app.use('/api/v1/hub', require('./routes/maklerHub'));
app.use('/api/v1/flow', require('./routes/flow'));
app.use('/api/v1/lagekarte', rateLimit({ windowMs: 60000, max: 240 }), require('./routes/lagekarte'));  // v3336 · OSM-Kacheln fuer die PDF-Lagekarte (Ablage, Ratenbremse)
app.use('/api/v1/kosten', require('./routes/kosten'));
app.use('/api/v1/agent', require('./routes/agent'));  // v3297 · DealPilot Flow Punkt 5: Co-Pilot ueber die API  // v3296 · DealPilot Flow Punkt 6: Freigabe kostenpflichtiger Stufen  // v3290 · DealPilot Flow: GET/PUT /flow/profil (Flow-Investor-Schnittstelle Punkt 3)  // v3190 · Makler-Hub-Anmeldung (Dateien/Makler-Hub/Anmeldung-Schnittstelle.md)
/* v2071 · Die Rechenkerne als Schnittstelle: Restnutzungsdauer (im Image)
   und Verkehrswert (im Marktbericht-Dienst). Eigener Namensraum, damit
   sie spaeter getrennt freigeschaltet und abgerechnet werden koennen. */
app.use('/api/v1/rechenkerne', require('./routes/rechenkerne'));
/* v3540 · Restnutzungsdauer beim unabhaengigen Gutachterpartner (Partner Form API, services/evalionClient.js).
   Nur Admin oder Zusatz 'gutachterpartner'; ohne EVALION_* in der Umgebung meldet die Route „nicht eingerichtet“. */
app.use('/api/v1/gutachterpartner', require('./routes/gutachterpartner'));
/* v3600 · Vorschau-Funktionen: welche dieses Konto sieht (services/vorschau.js, Liste vorschau-funktionen.json) */
app.use('/api/v1/vorschau', require('./routes/vorschau'));
app.use('/api/v1/ki-schluessel', require('./routes/kiSchluessel'));  // v6220 - eigener KI-Schluessel des Kunden (Vorschau ki_eigener_schluessel)
/* v1792 · DIE REIHENFOLGE DIESER ZWEI ZEILEN IST SICHERHEITSRELEVANT.
   routes/telegram.js beginnt mit router.use(authenticate). Stuende der
   Webhook dahinter, liefe er durch dieselbe Pruefung — und Telegram hat
   kein Nutzer-Token, also kaeme nie eine Nachricht an. Umgekehrt darf der
   Webhook-Pfad NICHTS von dem koennen, was die Einrichtung kann.
   Express nimmt den ERSTEN passenden Mount. */
app.use('/api/v1/portfolio-spiegel', require('./routes/portfolioSpiegel'));  // v1793 — der Browser legt ab, der Bot liest
app.use('/api/v1/telegram/webhook', require('./routes/telegramWebhook'));  // ohne authenticate (kommt von Telegram)
app.use('/api/v1/telegram', require('./routes/telegram'));  // v1791/v1792 — die Einrichtung, nur mit JWT
app.use('/api/v1/unterlagen', require('./routes/unterlagen'));  // v1833 — Flurkarte, Grundbuch, Altlasten, Baulasten, Bauakte
app.use('/api/v1/avm', avmRoutes);  // V326: AVM-Integration
app.use('/api/v1/immometrica', require('./routes/immometrica'));  // v655: ImmoMetrica
app.use('/api/v1/vivi', require('./routes/vivi'));  // v3950 · ViVi-Anbindung: einmal anlegen, danach nur lesen (v4350 Plan-Merkmal vivi ab Investor)
app.use('/api/v1/marktbericht', marktberichtRoutes);  // v539: Marktbericht-Proxy
app.use('/api/v1', resellerRoutes);  // V200
app.use('/api/v1/reseller', require('./routes/resellerPortal'));  // reseller-portal-p3
app.use('/api/v1/reseller-invite', require('./routes/resellerInvite'));  // reseller-invite-p5
app.use('/api/v1/partner', rateLimit({ windowMs: 60000, max: 240 }), require('./routes/partnerKunden').partner);  // v3357 · Partner-Cockpit
app.use('/api/v1/mein-partner', rateLimit({ windowMs: 60000, max: 240 }), require('./routes/partnerKunden').kunde);  // v3357 · Mein Partner
app.use('/api/v1/objekt-uebergabe', rateLimit({ windowMs: 60000, max: 60 }), require('./routes/objektUebergabe'));  // v3317 · Objekt an Kunden uebergeben (Kundenseite)
app.use('/api/v1/public/objekt-uebergabe', rateLimit({ windowMs: 60000, max: 240 }), require('./routes/objektUebergabe').bildRouter);  // v3317 · Titelfoto der Uebergabe-Mail
app.use('/api/v1/admin-reseller', require('./routes/resellerAdminPanel'));  // reseller-admin-panel-p7
/* v1423: Rabattcodes im Admin. Eigener Pfad statt Unterpfad von
   /api/v1/admin — dort haengt bereits admin.js mit eigenen :id-Routen,
   und ein spaeter ergaenztes /admin/:etwas koennte /admin/rabatte
   verschlucken. Dasselbe Muster wie admin-reseller. */
app.use('/api/v1/admin-rabatte', require('./routes/adminRabatte'));  // v1423
app.use('/api/v1/admin-gutachtenauftraege', require('./routes/adminGutachtenAuftraege'));  // v3590 · Admin › Gutachtenaufträge
app.use('/api/v1/admin-vorschau', require('./routes/adminVorschau'));  // v3600 · Admin › Vorschau
app.set('db', pool);

// API root info
app.get('/api/v1', (req, res) => {
  res.json({
    name: 'Junker Immobilien Backend',
    version: '1.0.0',
    endpoints: {
      auth: '/api/v1/auth',
      objects: '/api/v1/objects',
      users: '/api/v1/users (admin)',
      plans: '/api/v1/plans',
      subscription: '/api/v1/subscription',
      stripeWebhook: '/api/v1/webhooks/stripe',
      health: '/health'
    }
  });
});

// Root redirect to API info
app.get('/', (req, res) => res.redirect('/api/v1'));

// ── Error handlers (LAST) ──────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ── Startup ────────────────────────────────────────
async function start() {
  console.log('═══════════════════════════════════════════════');
  console.log(' Junker Immobilien Backend');
  console.log('═══════════════════════════════════════════════');
  console.log(`  Environment: ${config.env}`);
  console.log(`  Port: ${config.port}`);
  console.log(`  CORS: ${config.cors.origins.join(', ')}`);

  const dbOk = await testConnection();
  if (!dbOk) {
    console.error('✗ Database not reachable - start anyway (will retry on requests)');
  }

  const _server = app.listen(config.port, () => {
    console.log(`✓ Server listening on http://localhost:${config.port}`);
    console.log(`  Try: curl http://localhost:${config.port}/health`);
    console.log('───────────────────────────────────────────────');
  });
  // v779-lifecycle: taeglicher Abo-Lifecycle-Job. Laeuft als Dry-Run, solange
  // lifecycle_config.enabled=false (sendet/loescht nichts). Scharf nur ueber Admin 'Kundenbindung'.
  try {
    const lifecycleService = require('./services/lifecycleService');
    /* v3311: jeder Takt unter seiner Sperre (utils/taktSperre.js) - mit zwei Instanzen laeuft er nur einmal */
    const _runLc = require('./utils/taktSperre').takt('lifecycle', function () {
      return lifecycleService.scan({}).then(function (r) {
        console.log('[lifecycle] scan: enabled=' + r.enabled + ' dryRun=' + r.dryRun + ' actions=' + r.count);
      }).catch(function (e) { console.error('[lifecycle] scan failed:', e && e.message); });
    });
    setTimeout(_runLc, 60000);                  // einmal ~1min nach Boot
    setInterval(_runLc, 24 * 60 * 60 * 1000);   // danach taeglich
  } catch (e) { console.error('[lifecycle] init failed:', e && e.message); }

  // v799-retention-scheduler: taeglicher Kundenbindungs-Lauf (Auslauf + Inaktivitaet)
  try {
    const retentionService = require('./services/retentionService');
    const _RET_INTERVAL_MS = 24 * 60 * 60 * 1000; // taeglich
    const _runRetention = require('./utils/taktSperre').takt('retention', async () => {   /* v3311 */
      try {
        const r = await retentionService.runOnce({ dryRun: false });
        console.log('[retention] Lauf fertig:',
          'Auslauf', r.expiry.sent + '/' + r.expiry.candidates,
          '| Inaktiv', r.inactive.sent + '/' + r.inactive.candidates,
          '| Testphase', (r.testphase ? r.testphase.sent + '/' + r.testphase.candidates : '-'));
      } catch (e) {
        console.error('[retention] Lauf-Fehler:', e.message);
      }
    });
    setTimeout(_runRetention, 60 * 1000);          // erster Lauf 60s nach Start
    setInterval(_runRetention, _RET_INTERVAL_MS);  // danach taeglich
    console.log('✓ Retention-Scheduler aktiv (taeglich)');

    /* v3218 · W-12b · Erinnerung vor moeglicher Mieterhoehung. Nur Nutzer mit Einwilligung
       (user_settings 'erinnerungen'), je Termin hoechstens eine Mail (retention_log, kind
       'mieterhoehung'). Die Termine rechnet das Frontend beim Speichern (_soll_einheiten). */
    try {
      const mhErinnerung = require('./services/mieterhoehungErinnerung');
      const _runMh = require('./utils/taktSperre').takt('mieterhoehung', async () => {   /* v3311 */
        try {
          const r = await mhErinnerung.runOnce({ dryRun: false });
          console.log('[mieterhoehung] Lauf fertig: Nutzer', r.nutzer, '| Termine', r.termine,
            '| gesendet', r.gesendet, 'in', r.mails, 'Mails | schon erinnert', r.uebersprungen, '| Fehler', r.fehler);
        } catch (e) { console.error('[mieterhoehung] Lauf-Fehler:', e.message); }
      });
      setTimeout(_runMh, 2 * 60 * 1000);           // erster Lauf 2 min nach Start
      setInterval(_runMh, _RET_INTERVAL_MS);       // danach taeglich
    } catch (e) { console.error('[mieterhoehung] init failed:', e && e.message); }

    /* v3357 · Partner-Kunden: abgelaufene Fristen nach Platzentzug (eigenes Abo -> eigen, sonst trennen und loeschen) */
    try {
      const _pk = require('./services/partnerKunden');
      const _runPk = require('./utils/taktSperre').takt('partnerFristen', async () => {
        try { const r = await _pk.fristenAbarbeiten({}); if (r.length) console.log('[partner-fristen]', JSON.stringify(r)); }
        catch (e) { console.error('[partner-fristen] Lauf-Fehler:', e.message); }
        /* v3830 C · Loeschfristen im Partner-Cockpit (Meldungen, abgeschlossene Aufgaben, Verlauf der Uebergaben) */
        try { const r2 = await require('./services/partnerTeam').aufraeumen({}); if (Object.values(r2).some((x) => x)) console.log('[partner-loeschfristen]', JSON.stringify(r2)); }
        catch (e) { console.error('[partner-loeschfristen] Lauf-Fehler:', e.message); }
      });
      setTimeout(_runPk, 3 * 60 * 1000);
      setInterval(_runPk, _RET_INTERVAL_MS);
    } catch (e) { console.error('[partner-fristen] init failed:', e && e.message); }

    /* ══════════════════════════════════════════════════════════════════
       v1373 (B15) · DAS LOESCHKONZEPT MUSS AUCH LAUFEN
       ══════════════════════════════════════════════════════════════════
       Die Datenschutzerklaerung sagt seit v1373 zu: Sicherheitsereignisse
       nach 90 Tagen geloescht, Ereignisse mit Entscheidung nach drei
       Jahren.

       Eine Loeschfrist, die nur im Text steht, ist keine Loeschfrist -
       sie ist eine Zusage, die man nicht haelt. Deshalb laeuft sie hier
       mit, im selben taeglichen Takt wie die Kundenbindung.

       DIE DREI JAHRE FUER ENTSCHEIDUNGEN sind kein Selbstzweck: wer
       eingeschraenkt wurde, soll das im Streitfall nachvollziehen
       koennen, und die regelmaessige Verjaehrung betraegt drei Jahre
       (§ 195 BGB). Ein Protokoll, das vorher verschwindet, schuetzt
       weder den Anbieter noch den Nutzer.
       ══════════════════════════════════════════════════════════════════ */
    const _SEC_LOESCH_MS = 24 * 60 * 60 * 1000;
    const _secAufraeumen = require('./utils/taktSperre').takt('sicherheitLoeschen', async () => {   /* v3311 */
      try {
        const db = require('./db/pool');
        const r1 = await db.query(
          `DELETE FROM security_events
            WHERE created_at < NOW() - INTERVAL '90 days'
              AND art NOT IN ('eingeschraenkt','gesperrt','freigegeben')`);
        const r2 = await db.query(
          `DELETE FROM security_events
            WHERE created_at < NOW() - INTERVAL '3 years'`);
        if (r1.rowCount || r2.rowCount) {
          console.log('[sec-retention] geloescht:', r1.rowCount, 'Beobachtungen (>90 Tage),',
                      r2.rowCount, 'Entscheidungen (>3 Jahre)');
        }
        /* v2933 · Die Datenschutzerklaerung verspricht "IP nach 30 Tagen
           anonymisiert" - einen Lauf dafuer gab es nicht (Bestandsaufnahme
           23.10.2026). Die Zeilen bleiben, nur die Adresse faellt weg;
           fehlgeschlagene Admin-Anmeldungen ganz nach 30 Tagen. Zustimmungen
           (consent_log) nach 3 Jahren. */
        const r3 = await db.query(`UPDATE audit_log SET ip_address = NULL WHERE ip_address IS NOT NULL AND created_at < NOW() - INTERVAL '30 days'`);
        const r4 = await db.query(`UPDATE admin_audit_log SET ip = NULL WHERE ip IS NOT NULL AND created_at < NOW() - INTERVAL '30 days'`);
        const r5 = await db.query(`DELETE FROM admin_login_attempts WHERE created_at < NOW() - INTERVAL '30 days'`);
        const r6 = await db.query(`UPDATE auth_failures SET last_attempt_ip = NULL WHERE last_attempt_ip IS NOT NULL AND last_attempt_at < NOW() - INTERVAL '30 days'`);
        const r7 = await require('./services/consentService').aufraeumen();
        if (r3.rowCount || r4.rowCount || r5.rowCount || r6.rowCount || r7) {
          console.log('[ip-retention] IP entfernt:', r3.rowCount + r4.rowCount + r6.rowCount,
                      '· Admin-Anmeldeversuche geloescht:', r5.rowCount, '· Zustimmungen >3 Jahre:', r7);
        }
      } catch (e) {
        console.error('[sec-retention] Lauf-Fehler:', e.message);
      }
    });
    setTimeout(_secAufraeumen, 90 * 1000);
    setInterval(_secAufraeumen, _SEC_LOESCH_MS);
    console.log('✓ Sicherheits-Loeschlauf aktiv (90 Tage / 3 Jahre)');
    /* v3298 · Flow Investor Punkt 4: ImmoMetrica-Abruf - AUS, bis FLOW_IMMOMETRICA_JOB=an (Freigabe Marcel) */
    try { require('./services/immometricaFlow').starten(); } catch (eImo) { console.warn('[immometrica-flow] ' + eImo.message); }

  } catch (e) {
    console.error('✗ Retention-Scheduler konnte nicht starten:', e.message);
  }

  /* v1186: Die Stripe-Preis-IDs in `plans` gegen die lookup_keys abgleichen.
     Laeuft bei jedem Start, nicht als Migration — eine Migration kann nur
     feste IDs schreiben, und die sind je Umgebung verschieden. Migration
     065 hat auf diese Weise die Sandbox-IDs festgeschrieben; auf
     Produktion waere daran jeder Checkout gescheitert.

     Verzoegert, damit der Server zuerst antwortet: der Abgleich ist
     wichtig, aber nicht dringlicher als ein laufender Dienst. Faellt er
     aus, bleiben die alten Werte stehen und es steht im Log. */
  try {
    const plansSync = require('./db/plans-preise-sync');
    setTimeout(require('./utils/taktSperre').takt('plansSync', function () {   /* v3311 */
      return plansSync.sync({}).then(function (r) {
        if (!r.ok) console.warn('[plans-sync] uebersprungen:', r.reason);
      }).catch(function (e) {
        console.error('[plans-sync] fehlgeschlagen:', e && e.message);
      });
    }), 15000);
  } catch (e) {
    console.error('✗ plans-sync konnte nicht starten:', e.message);
  }

  /* v2245: Marktabhaengiger Bauzins. Taeglich 18:00 Serverzeit Bund-,
     Pfandbrief- und MFI-Reihen der Bundesbank holen und in
     markt_zins_tag / markt_bauzins_monat schreiben; beim Start nur, wenn
     der letzte Abruf aelter als ein Tag ist. Faellt der Abruf aus, rechnet
     der Dienst mit dem letzten DB-Stand weiter. */
  try {
    require('./services/bauzinsService').starteTakt();
  } catch (e) {
    console.error('✗ Bauzins-Takt konnte nicht starten:', e.message);
  }

  /* v3930 · landing-zahlen-live-1: Datenumfang der Landing einmal nach dem Start und taeglich neu messen
     (services/datenumfang.js, unter takt('landingZahlen')) - die Landing fragt GET /api/v1/public/datenumfang. */
  try {
    require('./services/datenumfang').starteTakt(pool);
  } catch (e) {
    console.error('✗ Datenumfang-Takt konnte nicht starten:', e.message);
  }

  /* v3940 · Einzel-Check: abgelaufene Kaeufe (Token-Hash + Zahlenstand, hoechstens 14 Tage) loeschen,
     unter takt('einzelcheckLoeschen'). Laeuft auch dort, wo der Einzel-Check abgeschaltet ist. */
  try {
    require('./services/einzelcheck').starteTakt();
  } catch (e) {
    console.error('✗ Einzel-Check-Takt konnte nicht starten:', e.message);
  }

  /* v7300 · Zwischenspeicher der Claude-Unterlagen (Marcel 10.12.2026): Vorgaenge ohne Uebernahme samt Dateien nach 7 Tagen loeschen,
     offene Akquise-Faelle behalten ihre Dateien, ab verworfen laufen 7 Tage. Unter takt('mcpZwischen'), stuendlich. */
  try {
    const _mcpZwischen = require('./utils/taktSperre').takt('mcpZwischen', function () {
      return require('./services/mcp/dokumente').zwischenAufraeumen().then(function (n) { if (n && (n.vorgaenge || n.dateien)) console.log('[mcp-zwischen] ' + n.vorgaenge + ' Vorgaenge, ' + n.dateien + ' Dateien geloescht'); })
        .catch(function (e) { console.error('[mcp-zwischen] Loeschen fehlgeschlagen:', e.message); });
    });
    setTimeout(_mcpZwischen, 5 * 60 * 1000);
    setInterval(_mcpZwischen, 60 * 60 * 1000);
  } catch (e) {
    console.error('✗ Zwischenspeicher-Takt konnte nicht starten:', e.message);
  }

  /* landing-zaehlen-3 · Landing-Zaehlung: Einzelereignisse (landing_events) nach 12 Monaten loeschen, vorher den
     Wochenstand anlegen. Unter takt('landingLoeschen'), taeglich. */
  try {
    require('./services/landingAuswertung').starteTakt(pool);
  } catch (e) {
    console.error('✗ Landing-Loeschtakt konnte nicht starten:', e.message);
  }

  /* v3950 · ViVi: verknuepfte Objekte lesen (nur GET), unter takt('viviAbruf'). Ohne verbundene Nutzer leer. */
  try {
    require('./services/vivi/viviDienst').starteTakt();
  } catch (e) {
    console.error('✗ ViVi-Takt konnte nicht starten:', e.message);
  }

  /* v4860 · Dokumentenablage: Löschfrist 90 Tage nach Vertragsende, unter takt('ablageFristen'). Erst scharf mit
     ABLAGE_FRIST_TAKT=1 (nach Nachweis auf Staging); ohne Schalter läuft er trocken und schreibt nur ins Log. */
  try {
    const _abl = require('./services/dateiAblage');
    const _scharf = String(process.env.ABLAGE_FRIST_TAKT || '') === '1';
    const _runAbl = require('./utils/taktSperre').takt('ablageFristen', async () => {
      try {
        const r = await _abl.fristLauf(_scharf ? { mail: _abl.fristMail } : { trocken: true });
        try { const w = await _abl.plattenWarnung({ trocken: !_scharf }); if (w.gewarnt) console.warn('[ablage-platte] ' + w.stand.belegt_pct + ' % belegt' + (_scharf ? ', Mail an ' + w.an : ' (trocken)')); } catch (e) {}
        if (r.neu || r.geloescht_konten || r.aufgehoben) console.log('[ablage-fristen]' + (_scharf ? '' : ' (trocken)'), JSON.stringify(r));
      } catch (e) { console.error('[ablage-fristen] Fehler:', e && e.message); }
    });
    setTimeout(_runAbl, 5 * 60 * 1000);
    setInterval(_runAbl, 24 * 60 * 60 * 1000);
  } catch (e) { console.error('✗ Ablage-Fristen-Takt konnte nicht starten:', e.message); }

  /* v4880 · Betrieb: Ampeln aus betrieb_messungen (Host-Takt tools/server/betrieb-sammeln.py), sofortige Mail bei Rot
     (Platte, Nachtsicherung, TLS, Wiederherstellungsprobe, Messung fehlt), Wochenmail montags. Mails nur mit BETRIEB_MAIL=1. */
  try {
    const _betr = require('./services/betrieb');
    const _betrScharf = String(process.env.BETRIEB_MAIL || '') === '1';
    const _runBetr = require('./utils/taktSperre').takt('betrieb', async () => {
      try {
        const r = await _betr.lauf(require('./db/pool'), { trocken: !_betrScharf });
        if (r.gesendet.length || r.rot.length) console.log('[betrieb]' + (_betrScharf ? '' : ' (trocken)'), JSON.stringify(r));
      } catch (e) { console.error('[betrieb] Fehler:', e && e.message); }
    });
    setTimeout(_runBetr, 3 * 60 * 1000);
    setInterval(_runBetr, 60 * 60 * 1000);
  } catch (e) { console.error('✗ Betriebs-Takt konnte nicht starten:', e.message); }

  // v507: WebSocket-Relay fuer Live-Transkription (OpenAI Realtime)
  /* v538-ws-removed: Realtime-WS-Live-Pfad entfernt. Web-Audio liefert auf manchen
     Geraeten Stille -> Realtime unbrauchbar. Live-Mitschrift laeuft seit v536 ueber
     POST /api/v1/ai/transcribe-chunk. voiceStream.js bleibt ungenutzt auf Platte. */
}

// Graceful shutdown
async function shutdown(signal) {
  console.log(`\n  Received ${signal}, shutting down...`);
  try {
    await pool.end();
    console.log('  ✓ Database pool closed');
  } catch (err) {
    console.error('  ✗ Error closing pool:', err.message);
  }
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => {
  console.error('✗ Unhandled rejection:', err);
});

start();

module.exports = app;
