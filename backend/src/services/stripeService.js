'use strict';
/**
 * Stripe Service
 *
 * Handles all Stripe API interactions: customer creation, checkout sessions,
 * customer portal, and webhook signature verification.
 *
 * Designed to fail gracefully if Stripe is not configured - in that case
 * paid plans simply aren't available, but the rest of the app works.
 */

const config = require('../config');
const { HttpError } = require('../middleware/errors');

let _stripe = null;

function getStripe() {
  if (_stripe) return _stripe;
  if (!config.stripe.secretKey) {
    throw new HttpError(503, 'Stripe is not configured on this server');
  }
  // Lazy-load only if needed (so backend starts without stripe key)
  const Stripe = require('stripe');
  _stripe = new Stripe(config.stripe.secretKey, {
    apiVersion: '2024-12-18.acacia',
    appInfo: {
      name: 'Junker Immobilien Backend',
      version: '1.0.0'
    }
  });
  return _stripe;
}

function isConfigured() {
  return Boolean(config.stripe.secretKey);
}

/**
 * Create or retrieve a Stripe customer for a user.
 * Idempotent - if customer exists, returns it.
 */
async function getOrCreateCustomer({ userId, email, name }) {
  const stripe = getStripe();
  const subscriptionService = require('./subscriptionService');

  const existing = await subscriptionService.getStripeCustomerId(userId);
  if (existing) {
    try {
      const c = await stripe.customers.retrieve(existing);
      if (!c.deleted) return c;
    } catch (e) {
      // Customer was deleted in Stripe - create a new one
    }
  }

  const customer = await stripe.customers.create({
    email,
    name,
    metadata: { userId }
  });

  await subscriptionService.linkStripeCustomer({
    userId,
    stripeCustomerId: customer.id,
    email
  });

  return customer;
}

/**
 * Create a Stripe Checkout Session for subscribing to a plan.
 *
 * @param {object} params
 * @param {string} params.userId
 * @param {string} params.email
 * @param {string} params.name
 * @param {string} params.priceId - Stripe price id (from plans table)
 * @param {string} params.successUrl
 * @param {string} params.cancelUrl
 * @param {string} [params.promoCode] - Flyer-Code (v1421), z. B. ERSTFLUG
 * @returns {Promise<{url: string, sessionId: string}>}
 */

/* ════════════════════════════════════════════════════════════════════════
   v1421 · Flyer-Code aufloesen

   Stripe kennt zwei Wege, einen Rabatt in einen Checkout zu bekommen, und
   sie SCHLIESSEN EINANDER AUS:
     allow_promotion_codes: true   -> der Kunde tippt ihn selbst ein
     discounts: [{promotion_code}] -> er ist schon drin
   Beides zusammen weist Stripe mit einem Fehler ab. Deshalb entscheidet
   diese Funktion, und der Aufrufer setzt genau EINES von beidem.

   FAIL-OPEN ist Absicht. Ein Code vom Flyer, den es nicht (mehr) gibt —
   abgelaufen, aufgebraucht, Tippfehler in der Druckerei — darf den Kauf
   NICHT verhindern. Dann greift wieder das Eingabefeld, und der Kunde
   kommt trotzdem zur Kasse. Ein verlorener Rabatt ist aergerlich, ein
   verlorener Kunde teurer.

   Der Code kommt vom Client und wird bewusst nicht vertraut: Stripe
   selbst prueft Gueltigkeit, Restplaetze und Produktbindung.
   ════════════════════════════════════════════════════════════════════ */
async function promoCodeAufloesen(stripe, code) {
  const pc = await promoCodeLesen(stripe, code);
  return pc ? pc.id : null;
}
/* landing-preise-2 · wie oben, liefert den ganzen Code (mit coupon), damit der Erstjahr-Rabatt den Nachlass vergleichen kann */
async function promoCodeLesen(stripe, code) {
  if (!code) return null;
  try {
    const res = await stripe.promotionCodes.list({
      code: String(code).trim(),
      active: true,
      limit: 1
    });
    const pc = res.data[0];
    if (!pc) return null;
    if (pc.coupon && pc.coupon.valid === false) return null;
    return pc;
  } catch (err) {
    return null;   /* stumm: siehe FAIL-OPEN oben */
  }
}

async function createCheckoutSession({ userId, email, name, priceId, successUrl, cancelUrl, promoCode, planId, billingInterval }) {
  const stripe = getStripe();
  const customer = await getOrCreateCustomer({ userId, email, name });

  const promo = await promoCodeLesen(stripe, promoCode);

  /* landing-preise-2 · Rabatt im ersten Jahr (Investor jaehrlich, nur Neukunden), services/erstjahrRabatt.js.
     Stripe nimmt im Checkout genau EINEN Rabatt: Erstjahr-Coupon ODER Code des Kunden (der hoehere Nachlass). */
  const ER = require('./erstjahrRabatt');
  let rabatt = promo ? { promotion_code: promo.id } : {};
  /* landing-preise-3 · jedes Intervall hat seinen eigenen Coupon (jährlich 85 € einmal, monatlich 10 € zwölfmal) */
  if (ER.giltFuer(planId, billingInterval) && ER.couponId(billingInterval)) {
    const neukunde = await ER.istNeukunde(userId, { query: require('../db/pool').query, stripe, stripeCustomerId: customer.id });
    rabatt = ER.entscheiden({ planId, intervall: billingInterval, neukunde, promo });
    /* Fehlt der Coupon im Stripe-Konto (z. B. Live vor tools/stripe-erstjahr-coupon-anlegen.mjs --live), darf der Kauf
       nicht abbrechen: ohne Rabatt weiter, Stripe zeigt dem Kunden vor dem Bezahlen den vollen Preis. Laut im Protokoll. */
    if (rabatt.coupon) {
      try {
        const c = await stripe.coupons.retrieve(rabatt.coupon);
        if (!c || c.valid === false) throw new Error('ungueltig');
      } catch (e) {
        console.error('[erstjahr-rabatt] Coupon ' + rabatt.coupon + ' fehlt oder ist ungueltig, Checkout ohne Rabatt: ' + e.message);
        rabatt = promo ? { promotion_code: promo.id } : {};
      }
    }
  }
  const promoId = rabatt.promotion_code || null;

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customer.id,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    /* genau EINES von beidem — siehe Kommentar oben */
    ...(rabatt.coupon
      ? { discounts: [{ coupon: rabatt.coupon }] }
      : promoId
        ? { discounts: [{ promotion_code: promoId }] }
        : { allow_promotion_codes: true }),
    billing_address_collection: 'required',
    /* v2248 · die abgefragte Anschrift auch am KUNDEN speichern - sonst
       landet sie nur an der Zahlungsart, und die Rechnung hat keinen
       Empfaenger mit Anschrift (ein Live-Kunde ohne Adresse gemessen). */
    customer_update: { address: 'auto', name: 'auto' },
    locale: 'de',
    automatic_tax: { enabled: false }, // Kleinunternehmer § 19 UStG - keine Steuer
    subscription_data: {
      metadata: { userId }
    },
    metadata: { userId, ...(promoId ? { flyer_promo: String(promoCode) } : {}), ...(rabatt.coupon ? { erstjahr_rabatt: rabatt.coupon } : {}) }
  });

  return { url: session.url, sessionId: session.id, erstjahrRabatt: !!rabatt.coupon };
}

/**
 * Create a customer portal session (for managing subscription, invoices, etc.).
 */
async function createPortalSession({ userId, returnUrl }) {
  const stripe = getStripe();
  const subscriptionService = require('./subscriptionService');
  const customerId = await subscriptionService.getStripeCustomerId(userId);
  if (!customerId) {
    /* v3642 · deutsche Meldung, Code fuer das Frontend */
    const e = new HttpError(409, 'Dein Plan ist ohne Zahlung freigeschaltet. Es gibt deshalb kein Abo, das du verwalten kannst.');
    e.code = 'kein_stripe_abo';
    throw e;
  }
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl
  });
  return { url: session.url };
}

/**
 * Verify a webhook signature and parse the event.
 * Throws if signature is invalid.
 */
function constructWebhookEvent(rawBody, signature) {
  const stripe = getStripe();
  if (!config.stripe.webhookSecret) {
    throw new HttpError(503, 'Stripe webhook secret not configured');
  }
  return stripe.webhooks.constructEvent(rawBody, signature, config.stripe.webhookSecret);
}

/**
 * Retrieve a Stripe subscription by id.
 */
async function getSubscription(stripeSubscriptionId) {
  const stripe = getStripe();
  return stripe.subscriptions.retrieve(stripeSubscriptionId, {
    expand: ['items.data.price']
  });
}

/**
 * Find which plan_id and billing_interval matches a Stripe price.
 * Looks up our plans table to find the match.
 */
async function resolvePlanFromPriceId(stripePriceId) {
  const { query } = require('../db/pool');
  const r = await query(
    `SELECT id AS plan_id,
       CASE
         WHEN stripe_price_monthly_id = $1 THEN 'monthly'
         WHEN stripe_price_yearly_id = $1 THEN 'yearly'
       END AS billing_interval
     FROM plans
     WHERE stripe_price_monthly_id = $1 OR stripe_price_yearly_id = $1
     LIMIT 1`,
    [stripePriceId]
  );
  return r.rows[0] || null;
}

module.exports = {
  getStripe,          /* v1184: der Bewertungs-Katalog braucht denselben Client */
  isConfigured,
  getOrCreateCustomer,
  createCheckoutSession,
  createPortalSession,
  constructWebhookEvent,
  getSubscription,
  resolvePlanFromPriceId
};
