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
 *
 * landing-preise-3 (Marcel 10.12.2026, Variante A): zweiter Fall Investor MONATLICH, in den ersten 12 Monaten
 * 24,99 € statt 34,99 €. Coupon amount_off 1000 EUR, duration repeating, duration_in_months 12, ID aus
 * STRIPE_COUPON_ERSTJAHR_MONAT (config.stripe.couponErstjahrMonat), „aus“ schaltet nur diesen Fall ab. Neukunde wie oben.
 * Vergleich mit einem Code des Kunden über den Nachlass im ersten Jahr (Monat: 12 Rechnungen, ein Code „once“ zählt
 * einmal, „repeating“ so viele Monate wie er läuft, höchstens 12, „forever“ 12). Beim Jahr ist das genau die erste
 * Rechnung, die Regel von landing-preise-2 bleibt also unverändert.
 */
const config = require('../config');

const PLAN = 'investor';
const INTERVALL = 'yearly';
const JAHRESPREIS_CENT = 38400;
const NACHLASS_CENT = 8500;

/* landing-preise-3 · die zwei Fälle. rechnungen = Rechnungen im ersten Jahr (für den Vergleich mit einem Code). */
const FAELLE = {
  yearly:  { intervall: 'yearly',  configFeld: 'couponErstjahr',      preisCent: JAHRESPREIS_CENT, nachlassCent: NACHLASS_CENT, duration: 'once',      monate: null, rechnungen: 1 },
  monthly: { intervall: 'monthly', configFeld: 'couponErstjahrMonat', preisCent: 3499,             nachlassCent: 1000,          duration: 'repeating', monate: 12,   rechnungen: 12 }
};
const MONATSPREIS_CENT = FAELLE.monthly.preisCent;
const NACHLASS_MONAT_CENT = FAELLE.monthly.nachlassCent;
const MONATE = FAELLE.monthly.monate;

function fall(intervall) { return FAELLE[intervall || 'yearly'] || null; }

/** Coupon-ID des Falls (ohne Angabe: jährlich, wie landing-preise-2). null = aus. */
function couponId(intervall) {
  const f = fall(intervall);
  if (!f) return null;
  const id = String((config.stripe && config.stripe[f.configFeld]) || '').trim();
  return id && id !== 'aus' ? id : null;
}

/** Paket und Intervall, ohne Neukunden-Prüfung (rein). Seit landing-preise-3 auch monatlich. */
function giltFuer(planId, intervall) {
  return planId === PLAN && !!FAELLE[intervall];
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

/** Nachlass eines Promotion-Codes in Cent über die ersten `rechnungen` Rechnungen (Vorgabe 1 = erste Rechnung). */
function promoNachlassCent(promo, preisCent, rechnungen) {
  const c = promo && promo.coupon;
  if (!c) return 0;
  const n = Math.max(1, rechnungen || 1);
  const wie = c.duration === 'forever' ? n : c.duration === 'repeating' ? Math.min(n, Math.max(1, c.duration_in_months || 1)) : 1;
  const je = c.amount_off ? Math.min(c.amount_off, preisCent) : c.percent_off ? Math.round(preisCent * c.percent_off / 100) : 0;
  return je * wie;
}

/**
 * Entscheidung für einen Checkout. Liefert { coupon } (Erstjahr), { promotion_code } (Code des Kunden) oder {}.
 * neukunde: Ergebnis von istNeukunde(); promo: aufgelöster Promotion-Code ({ id, coupon }) oder null.
 */
function entscheiden({ planId, intervall, neukunde, promo }) {
  const f = giltFuer(planId, intervall) ? fall(intervall) : null;
  const id = f ? couponId(intervall) : null;
  const erstjahr = !!(id && neukunde);
  if (!erstjahr) return promo ? { promotion_code: promo.id } : {};
  if (promo && promoNachlassCent(promo, f.preisCent, f.rechnungen) > f.nachlassCent * f.rechnungen) return { promotion_code: promo.id };
  return { coupon: id };
}

module.exports = {
  PLAN, INTERVALL, JAHRESPREIS_CENT, NACHLASS_CENT, MONATSPREIS_CENT, NACHLASS_MONAT_CENT, MONATE, FAELLE,
  couponId, giltFuer, istNeukunde, promoNachlassCent, entscheiden
};
