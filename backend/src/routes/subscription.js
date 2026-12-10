'use strict';
const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');

const subscriptionService = require('../services/subscriptionService');
const planService = require('../services/planService');
const usageService = require('../services/usageService');
const stripeService = require('../services/stripeService');

const router = express.Router();

router.use(authenticate);

/* ── promo-erstflug ────────────────────────────────────────────────────
 * GET /subscription/promo — hat DIESER Kunde den Founding-Rabatt?
 * Steht bewusst NICHT in unserer DB (kein neues Feld, keine Migration):
 * der Rabatt lebt an der Stripe-Subscription, dort lesen wir ihn.
 * Kein Abo / kein Stripe / Fehler -> { founding:false } (nie 500).
 * Bewusst GANZ OBEN eingehaengt, damit keine spaetere /:param-Route
 * '/promo' verschluckt. 5 min je User gecacht.
 * ------------------------------------------------------------------ */
const _foundingCache = new Map();
const FOUNDING_TTL_MS = 5 * 60 * 1000;

router.get('/promo', async (req, res) => {
  const uid = req.user && req.user.id;
  try {
    const hit = _foundingCache.get(uid);
    if (hit && (Date.now() - hit.t) < FOUNDING_TTL_MS) return res.json(hit.d);

    let out = { founding: false };
    const key = process.env.STRIPE_SECRET_KEY;
    if (key && uid) {
      const { query } = require('../db/pool');
      const r = await query(
        'SELECT stripe_subscription_id FROM subscriptions WHERE user_id = $1 LIMIT 1', [uid]
      );
      const subId = r.rows[0] && r.rows[0].stripe_subscription_id;
      if (subId) {
        const stripe = require('stripe')(key);
        const s = await stripe.subscriptions.retrieve(subId);
        // je nach API-Version: s.discount (Objekt) oder s.discounts (Array)
        let d = s.discount || null;
        if (!d && Array.isArray(s.discounts)) {
          d = s.discounts.find(function (x) { return x && typeof x === 'object'; }) || null;
        }
        const c = d && d.coupon;
        if (c && c.percent_off) {
          out = { founding: true, percent: c.percent_off, forever: c.duration === 'forever' };
        }
      }
    }
    _foundingCache.set(uid, { t: Date.now(), d: out });
    res.json(out);
  } catch (e) {
    console.warn('[promo/subscription]', e.message);
    res.json({ founding: false });
  }
});
/* ── promo-erstflug ENDE ─────────────────────────────────────────── */

// ── Schemas ──────────────────────────────────────────
const checkoutSchema = z.object({
  planId: z.string().min(1),
  billingInterval: z.enum(['monthly', 'yearly']),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
  /* v1421 · Flyer-Code. Der Kunde tippt ihn nie ab: er kommt ueber
     dealpilot.immo/erstflug herein, wird als Cookie auf .dealpilot.immo
     gemerkt und hier mitgeschickt. Bewusst NICHT streng validiert ausser
     in Form und Laenge — die Wahrheit ist Stripe, nicht dieses Schema.
     Ein unbekannter Code darf den Checkout NIE scheitern lassen. */
  promo: z.string().regex(/^[A-Za-z0-9_-]{2,50}$/).optional(),
  /* v2933 · Widerrufsverzicht § 356 Abs. 5 BGB - Pflicht, wird protokolliert */
  widerruf_verzicht: z.boolean().optional(),
  widerruf_version: z.string().max(40).optional()
});

const portalSchema = z.object({
  returnUrl: z.string().url().optional()
});

// ── Routes ───────────────────────────────────────────

/**
 * GET /subscription - current user's subscription status & plan limits
 */
router.get('/', async (req, res, next) => {
  try {
    const sub = await subscriptionService.getEffectivePlan(req.user.id);
    const usage = await usageService.getCurrentMonthUsage(req.user.id);
    /* v3642 · ohne Stripe-Abo (manuell freigeschaltet, Testkonto) gibt es kein Kundenportal - das Frontend sagt es statt still zu scheitern */
    let ueberStripe = false;
    try { const q = await require('../db/pool').query('SELECT 1 FROM subscriptions WHERE user_id = $1 AND stripe_subscription_id IS NOT NULL LIMIT 1', [req.user.id]); ueberStripe = q.rows.length > 0; } catch (e) {}
    /* landing-preise-2 · Rabatt im ersten Jahr: nur wer noch nie ein Abo hatte (dieselbe Zeile wie ueberStripe,
       die Zeile bleibt nach einer Kuendigung stehen). Das Preisfenster zeigt den Rabatt nur bei true. */
    let erstjahrRabatt = false, erstjahrRabattMonat = false;
    try {
      const ER = require('../services/erstjahrRabatt');
      const neu = !ueberStripe && (ER.couponId('yearly') || ER.couponId('monthly')) && await ER.istNeukunde(req.user.id, { query: require('../db/pool').query });
      erstjahrRabatt = !!(neu && ER.couponId('yearly'));
      erstjahrRabattMonat = !!(neu && ER.couponId('monthly'));   /* landing-preise-3 · Investor monatlich 24,99 in den ersten 12 Monaten */
    } catch (e) {}
    res.json({
      subscription: {
        plan_id: sub.plan_id,
        plan_name: sub.plan_name,
        plan_features: sub.plan_features,
        billing_interval: sub.billing_interval,
        status: sub.status,
        cancel_at_period_end: sub.cancel_at_period_end,
        current_period_start: sub.current_period_start,
        current_period_end: sub.current_period_end,
        trial_end: sub.trial_end,
        /* TR7-trial: Die Antwort ist eine FESTE Feldliste — was hier nicht
           steht, kommt im Browser nicht an. getEffectivePlan lieferte die
           drei Felder bereits, sie fielen hier still raus. Sub.isTrial()
           blieb dadurch false, obwohl die Testphase lief. */
        trial: sub.trial === true,
        trial_ends_at: sub.trial_ends_at || null,
        trial_days_left: (sub.trial_days_left != null ? sub.trial_days_left : 0),
        is_active: subscriptionService.isActive(sub),
        synthetic: sub.synthetic || false,
        downgraded: sub.downgraded || false,
        ueber_stripe: ueberStripe,
        erstjahr_rabatt: erstjahrRabatt,
        erstjahr_rabatt_monat: erstjahrRabattMonat,
        limits: {
          max_objects: sub.max_objects,
          max_users: sub.max_users,
          max_ai_analyses_monthly: sub.max_ai_analyses_monthly,
          max_pdf_exports_monthly: sub.max_pdf_exports_monthly,
          max_photo_uploads_per_object: sub.max_photo_uploads_per_object
        },
        usage: usage
      }
    });
  } catch (err) { next(err); }
});

/**
 * POST /subscription/checkout
 * Creates a Stripe Checkout session for upgrading.
 * Body: { planId, billingInterval, successUrl?, cancelUrl? }
 * Returns: { url }
 */
router.post('/checkout', validate({ body: checkoutSchema }), async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) {
      throw new HttpError(503, 'Payment system is not configured. Please contact support.');
    }

    const plan = await planService.getPlan(req.body.planId);
    if (!plan) throw new HttpError(404, 'Plan not found');
    if (plan.id === 'free') throw new HttpError(400, 'Cannot subscribe to free plan');
    /* v3610 · der Partner-Plan hat einen eigenen Kauf (mit Plaetzen, ohne Rabattcode-Feld): POST /subscription/partner/checkout */
    if (plan.id === 'partner') throw new HttpError(400, 'Der Partner-Plan wird über den Partner-Kauf gebucht.');

    const priceId = req.body.billingInterval === 'yearly'
      ? plan.stripe_price_yearly_id
      : plan.stripe_price_monthly_id;
    if (!priceId) {
      throw new HttpError(503, `${plan.name} (${req.body.billingInterval}) is not yet available for purchase`);
    }

    /* v2933 · ohne ausdruecklichen Widerrufsverzicht kein Checkout */
    try {
      await require('../services/consentService').widerrufVerzichtPruefen(req, { kauf: 'abo', plan: plan.id, intervall: req.body.billingInterval });
    } catch (e) {
      if (e.code === 'widerruf_verzicht_fehlt') throw new HttpError(400, e.message);
      throw e;
    }

    const successUrl = req.body.successUrl || `${getFrontendBase(req)}/subscription/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = req.body.cancelUrl || `${getFrontendBase(req)}/subscription/cancel`;

    const session = await stripeService.createCheckoutSession({
      userId: req.user.id,
      email: req.user.email,
      name: req.user.name,
      priceId,
      successUrl,
      cancelUrl,
      promoCode: req.body.promo || null,
      planId: plan.id,                              /* landing-preise-2 · Erstjahr-Rabatt */
      billingInterval: req.body.billingInterval
    });

    res.json({ url: session.url, sessionId: session.sessionId, erstjahr_rabatt: session.erstjahrRabatt === true });
  } catch (err) { next(err); }
});

/**
 * POST /subscription/portal
 * Creates a Stripe Customer Portal session for managing subscription.
 */
router.post('/portal', validate({ body: portalSchema }), async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) {
      throw new HttpError(503, 'Payment system is not configured');
    }
    const returnUrl = req.body.returnUrl || `${getFrontendBase(req)}/account`;
    const session = await stripeService.createPortalSession({
      userId: req.user.id,
      returnUrl
    });
    res.json({ url: session.url });
  } catch (err) { next(err); }
});

/* ── v3610 · Partner-Plan kaufen, kuendigen (services/partnerPlanKauf.js) ───────────────────────────────
   GET  /subscription/partner/angebot     Preise und Platzstaffel, so wie Stripe sie abrechnet
   POST /subscription/partner/checkout    { billingInterval, plaetze, teamplaetze?, widerruf_verzicht, widerruf_version }
                                          (v3960 · teamplaetze nur, wenn der Stripe-Preis da ist, sonst leise ohne)
   GET  /subscription/partner/folgen      was eine Kuendigung fuer die Kunden bedeutet
   POST /subscription/partner/kuendigen   { returnUrl } -> Kuendigungs-Ablauf im Stripe-Kundenportal
   Keine Testphase und kein Rabattcode: der Kauf ist ein direkter Kauf. */
const partnerKauf = require('../services/partnerPlanKauf');
function _partnerFehler(res, next, e) {
  /* Fehler aus partnerPlanKauf tragen .status (+ .detail als Klartext), HttpError traegt .statusCode - der geht an den zentralen Handler */
  if (e && e.status && !e.statusCode) return res.status(e.status).json({ error: e.message, message: e.detail || e.message });
  next(e);
}
router.get('/partner/angebot', async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) throw new HttpError(503, 'Payment system is not configured');
    const a = await partnerKauf.angebot();
    /* darf DIESER Nutzer kaufen? Eine Testphase (plan_trials) ist kein Abo und sperrt nicht; ein bezahltes Abo schon */
    const bezahlt = await require('../services/resellerService').hatBezahltesAbo(req.user.id);
    res.json(Object.assign(a, { darf_kaufen: !bezahlt, grund: bezahlt ? 'bezahltes_abo_vorhanden' : null }));
  } catch (e) { _partnerFehler(res, next, e); }
});
const partnerCheckoutSchema = z.object({
  billingInterval: z.enum(['monthly', 'yearly']),
  plaetze: z.number().int().min(0).max(partnerKauf.MAX_PLAETZE),
  teamplaetze: z.number().int().min(0).max(partnerKauf.MAX_PLAETZE).optional(),   /* v3960 · Logins ohne Inhaber */
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
  widerruf_verzicht: z.boolean().optional(),
  widerruf_version: z.string().max(40).optional(),
  avv_zustimmung: z.boolean().optional(),   /* v3620 · Pflicht, geprueft in avvService.pruefen (400 / 409) */
  avv_version: z.string().max(40).optional()
}).strict();   /* strict: ein mitgeschicktes promo/trial wird abgewiesen, nicht still verworfen */
router.post('/partner/checkout', validate({ body: partnerCheckoutSchema }), async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) throw new HttpError(503, 'Payment system is not configured');
    /* v3620 · ohne AVV-Haekchen kein Kauf (Art. 28 DSGVO) - vor dem Widerrufsverzicht, damit ohne AVV nichts protokolliert wird */
    try {
      await require('../services/avvService').pruefen(req, { weg: 'kauf', intervall: req.body.billingInterval, plaetze: req.body.plaetze });
    } catch (e) {
      if (e.code === 'avv_fehlt' || e.code === 'avv_version_veraltet') return res.status(e.status).json({ error: e.code, message: e.message });
      throw e;
    }
    try {
      await require('../services/consentService').widerrufVerzichtPruefen(req, { kauf: 'abo', plan: 'partner', intervall: req.body.billingInterval, plaetze: req.body.plaetze, teamplaetze: req.body.teamplaetze || 0 });
    } catch (e) {
      if (e.code === 'widerruf_verzicht_fehlt') throw new HttpError(400, e.message);
      throw e;
    }
    const base = getFrontendBase(req);
    const r = await partnerKauf.checkoutAnlegen({
      user: req.user, interval: req.body.billingInterval, plaetze: req.body.plaetze, teamplaetze: req.body.teamplaetze || 0,
      successUrl: req.body.successUrl || `${base}/?subscription=success&partner=1&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: req.body.cancelUrl || `${base}/?subscription=cancel`
    });
    res.json(r);
  } catch (e) { _partnerFehler(res, next, e); }
});
router.post('/partner/bestaetigen', async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) throw new HttpError(503, 'Payment system is not configured');
    res.json(await partnerKauf.bestaetigen({ userId: req.user.id, sessionId: req.body && req.body.sessionId }));
  } catch (e) { _partnerFehler(res, next, e); }
});
router.get('/partner/folgen', async (req, res, next) => {
  try {
    const rs = await require('../services/resellerService').getResellerForUser(req.user.id);
    const f = rs ? await partnerKauf.kuendigungsFolgen(rs.id) : { frist_tage: require('../services/partnerKunden').ENTZUG_FRIST_TAGE, kunden_platz: 0, kunden_eigen: 0, zum: 'periodenende' };
    res.json(f);
  } catch (e) { _partnerFehler(res, next, e); }
});
router.post('/partner/kuendigen', validate({ body: portalSchema }), async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) throw new HttpError(503, 'Payment system is not configured');
    const rs = await require('../services/resellerService').getResellerForUser(req.user.id);
    res.json(await partnerKauf.kuendigenLink({ userId: req.user.id, resellerId: rs && rs.id, returnUrl: req.body.returnUrl || `${getFrontendBase(req)}/` }));
  } catch (e) { _partnerFehler(res, next, e); }
});

function getFrontendBase(req) {
  // Best-effort guess. In production set FRONTEND_BASE_URL in config.
  return process.env.FRONTEND_BASE_URL ||
         req.headers.origin ||
         'http://localhost:8080';
}

/**
 * V63.92: POST /subscription/demo-change-plan
 *
 * V204 SECURITY-FIX (C1): Endpoint wird in Production deaktiviert.
 * Vorher konnte jeder eingeloggte User sich selbst auf jeden Plan
 * setzen (z.B. Pro statt Free) — kein Stripe-Check.
 *
 * Aktivierung jetzt nur wenn:
 *   - ENABLE_DEMO_PLAN_SWITCH=1 in .env (für Demo/Test-Modus)
 *   - ODER req.user.role === 'admin' (Marcel kann's für sich nutzen)
 *
 * Nach Stripe-Aktivierung (V205) sollte ENABLE_DEMO_PLAN_SWITCH=0 sein
 * und der echte /subscription/checkout-Pfad genutzt werden.
 *
 * Demo-Plan-Wechsel ohne Stripe. Schreibt direkt in die subscriptions-Tabelle
 * UND setzt die KI-Credits auf das neue Limit (current_period_used = 0,
 * Bonus-Credits bleiben erhalten — die hat der User bezahlt).
 *
 * Body: { planId: 'free'|'starter'|'investor'|'pro' }
 * Returns: { ok: true, demo: true, plan_id, credits: <neuer Credit-Status> }
 */
router.post('/demo-change-plan', async (req, res, next) => {
  try {
    // V204 SECURITY-FIX (C1): Plan-Switch nur erlauben wenn explizit aktiviert
    // oder Admin-Role. Sonst 403.
    const enableDemo = process.env.ENABLE_DEMO_PLAN_SWITCH === '1';
    const isAdmin    = req.user && req.user.role === 'admin';
    if (!enableDemo && !isAdmin) {
      return res.status(403).json({
        error: 'Plan-Wechsel über diesen Endpoint nicht erlaubt. Bitte den regulären Upgrade-Pfad nutzen.',
        code: 'DEMO_SWITCH_DISABLED'
      });
    }
    const { query } = require('../db/pool');
    const aiCreditsService = require('../services/aiCreditsService');
    const planId = String((req.body || {}).planId || '').toLowerCase();
    /* v1161-PLANS: 'business' raus. Marcel am 13.08.: „business und
       enterprise gibt es gar nicht mehr." Die Zeilen sind seit demselben Tag
       unsichtbar (is_public/is_active = false) und werden geloescht — ein
       akzeptierter planId, der auf keine Zeile in `plans` zeigt, laeuft in
       einen Fremdschluesselfehler (subscriptions.plan_id -> plans.id).
       biz-1 (04.12.2026): Der Legacy-Rueckfall auf 'free' ist entfernt, das
       letzte Testabo auf 'business' ist geloescht. Die Plan-Zeilen bleiben inaktiv. */
    const VALID_PLANS = ['free', 'starter', 'investor', 'pro'];
    if (!VALID_PLANS.includes(planId)) {
      return res.status(400).json({ error: 'Ungültige planId. Erlaubt: ' + VALID_PLANS.join(', ') });
    }

    // Plan-Existenz prüfen
    const planExists = await query(`SELECT id FROM plans WHERE id = $1`, [planId]);
    if (!planExists.rowCount) {
      return res.status(404).json({ error: 'Plan "' + planId + '" existiert nicht in der Datenbank.' });
    }

    // Subscription upserten — Demo: status='active', stripe_-Felder bleiben NULL
    const userId = req.user.id;
    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    if (planId === 'free') {
      // Free → Subscription-Row löschen oder auf 'canceled' setzen
      await query(`
        UPDATE subscriptions
        SET plan_id = 'free', status = 'active', updated_at = NOW()
        WHERE user_id = $1
      `, [userId]);
      // Falls keine Row existiert: das ist ok — kein INSERT nötig (synthetic-Free greift)
    } else {
      const upsert = await query(`
        UPDATE subscriptions
        SET plan_id = $2, status = 'active', billing_interval = 'monthly',
            current_period_start = $3, current_period_end = $4, updated_at = NOW()
        WHERE user_id = $1
      `, [userId, planId, now, periodEnd]);
      if (upsert.rowCount === 0) {
        await query(`
          INSERT INTO subscriptions (user_id, plan_id, status, billing_interval, current_period_start, current_period_end)
          VALUES ($1, $2, 'active', 'monthly', $3, $4)
        `, [userId, planId, now, periodEnd]);
      }
    }

    // Credits zurücksetzen — neuer Plan = neue Periode (current_period_used = 0)
    // Bonus-Credits bleiben erhalten (gekauft = bezahlt). Period-Start auf jetzt.
    await query(`
      INSERT INTO ai_credits_user (user_id) VALUES ($1)
      ON CONFLICT (user_id) DO NOTHING
    `, [userId]);
    await query(`
      UPDATE ai_credits_user
      SET current_period_used  = 0,
          current_period_start = date_trunc('month', NOW())::date,
          updated_at = NOW()
      WHERE user_id = $1
    `, [userId]);

    // Log-Eintrag damit nachvollziehbar bleibt
    try {
      await query(`
        INSERT INTO ai_credits_log (user_id, endpoint, cost, source, meta)
        VALUES ($1, 'demo_plan_change', 0, 'demo', $2)
      `, [userId, JSON.stringify({ new_plan: planId })]);
    } catch (e) { /* nicht kritisch */ }

    const credits = await aiCreditsService.getStatus(userId);
    res.json({ ok: true, demo: true, plan_id: planId, credits: credits });
  } catch (err) { next(err); }
});

module.exports = router;
