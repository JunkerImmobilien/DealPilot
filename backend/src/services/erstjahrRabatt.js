'use strict';
/* erstjahrRabatt.js · landing-preise-2 (10.12.2026)
 *
 * Rabatt im ersten Jahr: NUR Investor, NUR jährlich, NUR Neukunden. Erstes Jahr 299 € statt 384 €, danach 384 €.
 * Quelle der Beträge: frontend/js/erstjahr-rabatt.js (frontend/ liegt nicht im Backend-Image, deshalb stehen
 * Paket, Intervall und Nachlass hier als Konstanten; tools/erstjahr-rabatt-pruefen.mjs hält beide gleich).
 *
 * Stripe: Coupon amount_off 8500 EUR, duration once (die erste Rechnung des Jahresabos), ID aus der Umgebung
 * STRIPE_COUPON_ERSTJAHR (config.stripe.couponErstjahr). Leer oder „aus“ = Rabatt aus, die Seiten sagen ihn dann
 * trotzdem an, deshalb gehört der Schalter nur zusammen mit dem Landing-Text umgelegt.
 *
 * Neukunde = für diesen Nutzer gibt es KEIN Abo, weder in der Tabelle subscriptions (stripe_subscription_id, auch
 * gekündigt, die Zeile bleibt stehen) noch beim Stripe-Kunden (subscriptions status all). Eine Testphase (plan_trials)
 * ist kein Abo, wer aus der Testphase kauft, ist Neukunde.
 *
 * Trifft ein Flyer- oder Anrechnungscode (promotion code) auf den Rabatt, geht der mit dem höheren Nachlass auf der
 * ersten Rechnung vor. Stripe nimmt im Checkout nur EINEN Rabatt.
 */
const config = require('../config');

const PLAN = 'investor';
const INTERVALL = 'yearly';
const JAHRESPREIS_CENT = 38400;
const NACHLASS_CENT = 8500;

function couponId() {
  const id = String((config.stripe && config.stripe.couponErstjahr) || '').trim();
  return id && id !== 'aus' ? id : null;
}

/** Paket und Intervall, ohne Neukunden-Prüfung (rein). */
function giltFuer(planId, intervall) {
  return planId === PLAN && intervall === INTERVALL;
}

/** Hatte der Nutzer je ein Abo? query und stripe werden übergeben (Prüfer setzt Attrappen ein). */
async function istNeukunde(userId, { query, stripe, stripeCustomerId }) {
  const r = await query(
    'SELECT 1 FROM subscriptions WHERE user_id = $1 AND stripe_subscription_id IS NOT NULL LIMIT 1',
    [userId]
  );
  if (r.rows.length) return false;
  if (stripe && stripeCustomerId) {
    const subs = await stripe.subscriptions.list({ customer: stripeCustomerId, status: 'all', limit: 1 });
    if (subs && subs.data && subs.data.length) return false;
  }
  return true;
}

/** Nachlass eines Promotion-Codes auf der ersten Rechnung in Cent (für den Vergleich mit dem Erstjahr-Rabatt). */
function promoNachlassCent(promo, preisCent) {
  const c = promo && promo.coupon;
  if (!c) return 0;
  if (c.amount_off) return c.amount_off;
  if (c.percent_off) return Math.round(preisCent * c.percent_off / 100);
  return 0;
}

/**
 * Entscheidung für einen Checkout. Liefert { coupon } (Erstjahr), { promotion_code } (Code des Kunden) oder {}.
 * neukunde: Ergebnis von istNeukunde(); promo: aufgelöster Promotion-Code ({ id, coupon }) oder null.
 */
function entscheiden({ planId, intervall, neukunde, promo }) {
  const id = couponId();
  const erstjahr = !!(id && neukunde && giltFuer(planId, intervall));
  if (!erstjahr) return promo ? { promotion_code: promo.id } : {};
  if (promo && promoNachlassCent(promo, JAHRESPREIS_CENT) > NACHLASS_CENT) return { promotion_code: promo.id };
  return { coupon: id };
}

module.exports = { PLAN, INTERVALL, JAHRESPREIS_CENT, NACHLASS_CENT, couponId, giltFuer, istNeukunde, promoNachlassCent, entscheiden };
