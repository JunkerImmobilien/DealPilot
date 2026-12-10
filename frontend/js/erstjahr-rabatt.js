/* erstjahr-rabatt.js · landing-preise-2 — DIE EINE QUELLE des Rabatts im ersten Jahr (Marcel 10.12.2026)
 *
 * Marcel 10.12.2026: „die paket demo kannst du einbauen mit dem rabatt für das jahr unter den paketen“.
 * Regel: NUR Paket Investor, NUR Neukunden (noch nie ein Abo über Stripe). Keine Frist (keine erfunden).
 *   Jährlich: erstes Jahr 299 € statt 384 € (Nachlass 85 €, entspricht 24,92 € im Monat), ab dem zweiten Jahr 384 €.
 *   Monatlich (landing-preise-3, Marcel 10.12.2026, Variante A): in den ersten 12 Monaten 24,99 € statt 34,99 €,
 *     danach 34,99 €. Der Preis bleibt, der Nachlass läuft über einen eigenen Coupon (amount_off 1000 EUR,
 *     duration repeating, duration_in_months 12). Bei „jährlich“ bleibt die Darstellung wie in landing-preise-2
 *     (Marcel: „dann aber jahres preis auch so lassen“), kein durchgestrichener Monatswert beim Jahrespreis.
 *   Pro Kauf gilt EIN Rabatt (Stripe nimmt nur einen), mit Flyer-/Anrechnungscode der, der mehr spart.
 *
 * Umsetzung in Stripe: Jahr = Coupon amount_off 8500 EUR, duration once (gilt für die erste Rechnung des Jahresabos,
 * danach verlängert das Abo zum normalen Jahrespreis). Monat = Coupon amount_off 1000 EUR, duration repeating,
 * duration_in_months 12. Die Coupon-IDs kommen im Backend aus der Umgebung (STRIPE_COUPON_ERSTJAHR bzw.
 * STRIPE_COUPON_ERSTJAHR_MONAT, Vorgaben in backend/src/config.js, „aus“ schaltet ab), angelegt von
 * tools/stripe-erstjahr-coupon-anlegen.mjs.
 *
 * Wer liest diese Datei:
 *   frontend/index.html                   Preisfenster (pricing-modal.js) und Einstellungen › Plan (settings.js)
 *   frontend/landing/preise-seite.js      preise.html und Startseite (lädt sie vom App-Host, Rückfalltext im HTML)
 *   tools/stripe-erstjahr-coupon-anlegen.mjs  Betrag des Coupons
 *   tools/erstjahr-rabatt-pruefen.mjs     Quelle gegen config.js PRICING, Backend-Regel, Landing-Rückfall, Gegenproben
 * Das Backend (services/erstjahrRabatt.js) führt Paket und Intervall als eigene Konstanten (frontend/ liegt nicht im
 * Image), der Prüfer hält beide gleich. Kein Rechenkern, liest keine Einstellungen.
 * Preis ändern = hier ändern, neue VERSION, neuer Coupon (neue ID), Prüfer laufen lassen.
 */
(function (root, fabrik) {
  var api = fabrik();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DpErstjahr = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var VERSION = 'landing-preise-3';
  var PLAN = 'investor';
  var INTERVALL = 'yearly';
  var JAHRESPREIS = 384;      /* = config.js PRICING.investor.price_yearly_eur, der Prüfer hält es fest */
  var ERSTES_JAHR = 299;
  /* landing-preise-3 · Monat: 24,99 € statt 34,99 € in den ersten 12 Monaten */
  var MONATSPREIS = 34.99;    /* = config.js PRICING.investor.price_monthly_eur, der Prüfer hält es fest */
  var MONAT_ERST = 24.99;
  var MONATE = 12;

  function eur(n) {
    var r = Math.round(Number(n) * 100) / 100;
    var s = (r % 1 ? r.toFixed(2) : String(r)).replace('.', ',');
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /** Gilt der Rabatt für dieses Paket und Intervall? (Neukunde prüft das Backend) */
  function gilt(plan, intervall) {
    return plan === PLAN && (intervall === INTERVALL || intervall === 'j' || intervall === 'year');
  }

  /** Gilt der Monatsrabatt für dieses Paket und Intervall? (Neukunde prüft das Backend) */
  function giltMonat(plan, intervall) {
    return plan === PLAN && (intervall === 'monthly' || intervall === 'm' || intervall === 'month');
  }

  var MONAT = {
    PLAN: PLAN,
    INTERVALL: 'monthly',
    MONATSPREIS: MONATSPREIS,
    ERSTER_PREIS: MONAT_ERST,
    MONATE: MONATE,
    NACHLASS: Math.round((MONATSPREIS - MONAT_ERST) * 100) / 100,   /* 10 € je Monat */
    NACHLASS_CENT: Math.round((MONATSPREIS - MONAT_ERST) * 100),    /* 1000, Betrag des Stripe-Coupons */
    gilt: giltMonat,
    /** Der Satz unter den Karten bei „monatlich“. */
    text: function () {
      return 'In den ersten ' + MONATE + ' Monaten ' + eur(MONAT_ERST) + ' € statt ' + eur(MONATSPREIS) + ' € · danach ' + eur(MONATSPREIS) + ' € im Monat';
    },
    /** Die Zeile unter dem Preis der Investor-Karte bei „monatlich“. */
    notiz: function () {
      return 'in den ersten ' + MONATE + ' Monaten, danach ' + eur(MONATSPREIS) + ' €';
    },
    /** Text für Vorleser am durchgestrichenen Preis. */
    regulaer: function () {
      return 'regulär ' + eur(MONATSPREIS) + ' €';
    }
  };

  return {
    VERSION: VERSION,
    MONAT: MONAT,
    PLAN: PLAN,
    INTERVALL: INTERVALL,
    JAHRESPREIS: JAHRESPREIS,
    ERSTES_JAHR: ERSTES_JAHR,
    NACHLASS: JAHRESPREIS - ERSTES_JAHR,                       /* 85 € */
    NACHLASS_CENT: Math.round((JAHRESPREIS - ERSTES_JAHR) * 100), /* 8500, Betrag des Stripe-Coupons */
    MONAT_ERSTES_JAHR: Math.round(ERSTES_JAHR / 12 * 100) / 100,  /* 24,92 € */
    gilt: gilt,
    eur: eur,
    /** Der eine Satz unter den Karten bzw. auf der Investor-Karte bei „jährlich“. */
    text: function () {
      return 'Im ersten Jahr ' + eur(ERSTES_JAHR) + ' € statt ' + eur(JAHRESPREIS) + ' € · danach ' + eur(JAHRESPREIS) + ' € im Jahr';
    },
    /** Kurzform für die Karte: „entspricht 24,92 € im Monat im ersten Jahr“ */
    monatText: function () {
      return 'entspricht ' + eur(Math.round(ERSTES_JAHR / 12 * 100) / 100) + ' € im Monat im ersten Jahr';
    }
  };
});
